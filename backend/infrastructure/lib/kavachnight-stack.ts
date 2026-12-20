import * as path from 'node:path'
import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib'
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2'
import * as apigwv2Authorizers from 'aws-cdk-lib/aws-apigatewayv2-authorizers'
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations'
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb'
import * as events from 'aws-cdk-lib/aws-events'
import * as targets from 'aws-cdk-lib/aws-events-targets'
import * as iam from 'aws-cdk-lib/aws-iam'
import * as lambdaNode from 'aws-cdk-lib/aws-lambda-nodejs'
import * as lambda from 'aws-cdk-lib/aws-lambda'
import * as logs from 'aws-cdk-lib/aws-logs'
import * as s3 from 'aws-cdk-lib/aws-s3'
import * as sfn from 'aws-cdk-lib/aws-stepfunctions'
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks'
import type { Construct } from 'constructs'

const SRC = path.join(__dirname, '..', '..', 'src')

export class KavachNightStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props)
    const voiceRetentionDays = Number(this.node.tryGetContext('voiceRetentionDays') ?? 7)
    if (!Number.isInteger(voiceRetentionDays) || voiceRetentionDays < 1 || voiceRetentionDays > 30) {
      throw new Error('voiceRetentionDays must be an integer between 1 and 30')
    }

    // ---------------------------------------------------------------
    // Storage
    // ---------------------------------------------------------------
    const usersTable = new dynamodb.Table(this, 'UsersTable', {
      tableName: 'KavachNight-Users',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    })

    const incidentsTable = new dynamodb.Table(this, 'IncidentsTable', {
      tableName: 'KavachNight-Incidents',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    })
    incidentsTable.addGlobalSecondaryIndex({
      indexName: 'byUser',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'startedAt', type: dynamodb.AttributeType.STRING },
    })

    const environmentTable = new dynamodb.Table(this, 'EnvironmentalReadingsTable', {
      tableName: 'KavachNight-EnvironmentalReadings',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'timestamp', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'ttl',
    })

    const environmentAlertsTable = new dynamodb.Table(this, 'EnvironmentalAlertsTable', {
      tableName: 'KavachNight-EnvironmentalAlerts',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    })

    const checkInsTable = new dynamodb.Table(this, 'CheckInsTable', {
      tableName: 'KavachNight-CheckIns',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    })
    checkInsTable.addGlobalSecondaryIndex({
      indexName: 'byUser',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sentAt', type: dynamodb.AttributeType.STRING },
    })

    const triageTable = new dynamodb.Table(this, 'TriageMessagesTable', {
      tableName: 'KavachNight-TriageMessages',
      partitionKey: { name: 'incidentId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'at', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    })

    const reportsTable = new dynamodb.Table(this, 'ReportsTable', {
      tableName: 'KavachNight-Reports',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    })

    const careReportsTable = new dynamodb.Table(this, 'KavachCareReportsTable', {
      tableName: 'KavachNight-CareReports',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'ttl',
      removalPolicy: RemovalPolicy.RETAIN,
    })
    careReportsTable.addGlobalSecondaryIndex({
      indexName: 'byUser',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'periodStart', type: dynamodb.AttributeType.STRING },
    })

    const settingsTable = new dynamodb.Table(this, 'SettingsTable', {
      tableName: 'KavachNight-Settings',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    })

    const voiceSessionsTable = new dynamodb.Table(this, 'VoiceSessionsTable', {
      tableName: 'KavachNight-VoiceSessions',
      partitionKey: { name: 'sessionId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'expiresAt',
      removalPolicy: RemovalPolicy.RETAIN,
    })

    const signalsTable = new dynamodb.Table(this, 'SignalsTable', {
      tableName: 'KavachNight-Signals',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'at', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'ttl',
    })

    const auditLogsTable = new dynamodb.Table(this, 'AuditLogsTable', {
      tableName: 'KavachNight-AuditLogs',
      partitionKey: { name: 'incidentId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'at', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    })

    // Holds both responder profiles and OTP dispatch records -- see the
    // comment at the top of services/relayService.ts.
    const respondersTable = new dynamodb.Table(this, 'RespondersTable', {
      tableName: 'KavachNight-Responders',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    })
    respondersTable.addGlobalSecondaryIndex({
      indexName: 'byIncident',
      partitionKey: { name: 'incidentId', type: dynamodb.AttributeType.STRING },
    })

    const clinicsTable = new dynamodb.Table(this, 'ClinicsTable', {
      tableName: 'KavachNight-Clinics',
      partitionKey: { name: 'id', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    })

    const reportsBucket = new s3.Bucket(this, 'ReportsBucket', {
      bucketName: `kavachnight-reports-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.RETAIN,
      enforceSSL: true,
      lifecycleRules: [{ expiration: Duration.days(365) }],
    })

    const auditBucket = new s3.Bucket(this, 'AuditBucket', {
      bucketName: `kavachnight-audit-trail-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.RETAIN,
      objectLockEnabled: true, // append-only audit trail
    })

    const voiceBucket = new s3.Bucket(this, 'VoiceBucket', {
      bucketName: `kavachnight-voice-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
      lifecycleRules: [{ expiration: Duration.days(voiceRetentionDays), enabled: true }],
      cors: [
        {
          allowedOrigins: ['*'],
          allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
          allowedHeaders: ['content-type', 'x-amz-server-side-encryption'],
          exposedHeaders: ['ETag'],
          maxAge: Duration.hours(1).toSeconds(),
        },
      ],
    })

    const transcribeAccessRole = new iam.Role(this, 'VoiceTranscribeAccessRole', {
      assumedBy: new iam.ServicePrincipal('transcribe.amazonaws.com'),
    })
    voiceBucket.grantReadWrite(transcribeAccessRole)

    const tables = [
      usersTable,
      incidentsTable,
      environmentTable,
      environmentAlertsTable,
      checkInsTable,
      triageTable,
      reportsTable,
      settingsTable,
      careReportsTable,
      signalsTable,
      auditLogsTable,
      respondersTable,
      clinicsTable,
    ]

    const sharedEnv = {
      USERS_TABLE: usersTable.tableName,
      INCIDENTS_TABLE: incidentsTable.tableName,
      ENVIRONMENT_TABLE: environmentTable.tableName,
      ENVIRONMENT_ALERTS_TABLE: environmentAlertsTable.tableName,
      CHECKINS_TABLE: checkInsTable.tableName,
      TRIAGE_TABLE: triageTable.tableName,
      REPORTS_TABLE: reportsTable.tableName,
      SETTINGS_TABLE: settingsTable.tableName,
      CARE_REPORTS_TABLE: careReportsTable.tableName,
      VOICE_SESSIONS_TABLE: voiceSessionsTable.tableName,
      SIGNALS_TABLE: signalsTable.tableName,
      AUDIT_LOGS_TABLE: auditLogsTable.tableName,
      RESPONDERS_TABLE: respondersTable.tableName,
      CLINICS_TABLE: clinicsTable.tableName,
      REPORTS_BUCKET: reportsBucket.bucketName,
      VOICE_BUCKET: voiceBucket.bucketName,
      AUDIT_BUCKET: auditBucket.bucketName,
    }

    // ---------------------------------------------------------------
    // Helper to define a Node Lambda with shared bundling settings.
    // X-Ray active tracing and a 2-week log retention satisfy the
    // "CloudWatch logging" / "X-Ray instrumentation" requirements without
    // needing manual SDK instrumentation in every handler.
    // ---------------------------------------------------------------
    const makeFn = (id: string, entry: string, handlerName = 'handler', extraEnv: Record<string, string> = {}) =>
      new lambdaNode.NodejsFunction(this, id, {
        entry: path.join(SRC, entry),
        handler: handlerName,
        runtime: lambda.Runtime.NODEJS_22_X,
        memorySize: 256,
        timeout: Duration.seconds(15),
        environment: { ...sharedEnv, ...extraEnv },
        bundling: { minify: true, sourceMap: true, target: 'node22' },
        tracing: lambda.Tracing.ACTIVE,
        logRetention: logs.RetentionDays.ONE_MONTH,
      })

    // ---------------------------------------------------------------
    // API resource-group Lambdas (one per route group, matching
    // docs/API_CONTRACT.md)
    // ---------------------------------------------------------------
    const dashboardFn = makeFn('DashboardFn', 'handlers/dashboard.ts')
    const usersFn = makeFn('UsersFn', 'handlers/users.ts')
    const environmentFn = makeFn('EnvironmentFn', 'handlers/environment.ts')
    const riskFn = makeFn('RiskFn', 'handlers/risk.ts')
    const incidentsFn = makeFn('IncidentsFn', 'handlers/incidents.ts')
    const checkinFn = makeFn('CheckinFn', 'handlers/checkin.ts')
    const triageFn = makeFn('TriageFn', 'handlers/triage.ts', 'handler', {
      BEDROCK_MODEL_ID: 'anthropic.claude-3-5-haiku-20241022-v1:0',
      AI_TRIAGE_TIMEOUT_MS: '8000',
    })
    const voiceFn = makeFn('VoiceFn', 'handlers/voice.ts', 'handler', {
      BEDROCK_MODEL_ID: 'anthropic.claude-3-5-haiku-20241022-v1:0',
      AI_TRIAGE_TIMEOUT_MS: '8000',
      VOICE_UPLOAD_EXPIRES_SECONDS: '600',
      VOICE_PLAYBACK_EXPIRES_SECONDS: '300',
      VOICE_MAX_AUDIO_BYTES: String(10 * 1024 * 1024),
      VOICE_RETENTION_DAYS: String(voiceRetentionDays),
      VOICE_TRANSCRIBE_ROLE_ARN: transcribeAccessRole.roleArn,
    })
    const reportsFn = makeFn('ReportsFn', 'handlers/reports.ts')
    const notificationsFn = makeFn('NotificationsFn', 'handlers/notifications.ts')
    const settingsFn = makeFn('SettingsFn', 'handlers/settings.ts')
    const kavachCareFn = makeFn('KavachCareFn', 'handlers/kavachCare.ts', 'handler', {
      BEDROCK_MODEL_ID: 'anthropic.claude-3-5-haiku-20241022-v1:0',
      AI_TRIAGE_TIMEOUT_MS: '8000',
      MORNING_AUDIT_HOURS: '8',
      MORNING_AUDIT_TIME: '07:00',
      MORNING_AUDIT_TIMEZONE: 'Asia/Kolkata',
    })
    const signalsFn = makeFn('SignalsFn', 'handlers/signals.ts')
    const relayFn = makeFn('RelayFn', 'handlers/relay.ts')
    const routeFn = makeFn('RouteFn', 'handlers/route.ts')

    const apiFns = [
      dashboardFn,
      usersFn,
      environmentFn,
      riskFn,
      incidentsFn,
      checkinFn,
      triageFn,
      reportsFn,
      notificationsFn,
      settingsFn,
      kavachCareFn,
      signalsFn,
      relayFn,
      routeFn,
    ]
    for (const table of tables) {
      for (const fn of apiFns) table.grantReadWriteData(fn)
    }
    for (const table of [usersTable, incidentsTable, environmentTable, checkInsTable, triageTable]) {
      table.grantReadWriteData(voiceFn)
    }
    voiceSessionsTable.grantReadWriteData(voiceFn)
    reportsBucket.grantReadWrite(reportsFn)
    reportsBucket.grantReadWrite(incidentsFn)
    auditBucket.grantReadWrite(incidentsFn)
    voiceBucket.grantReadWrite(voiceFn)
    voiceFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['transcribe:StartTranscriptionJob', 'transcribe:GetTranscriptionJob'],
        resources: [`arn:${this.partition}:transcribe:${this.region}:${this.account}:transcription-job/kn-voice-*`],
      }),
    )
    voiceFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['iam:PassRole'],
        resources: [transcribeAccessRole.roleArn],
        conditions: { StringEquals: { 'iam:PassedToService': 'transcribe.amazonaws.com' } },
      }),
    )
    voiceFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['polly:SynthesizeSpeech'],
        resources: ['*'],
      }),
    )
    voiceFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: ['*'],
      }),
    )
    triageFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: ['*'],
      }),
    )
    kavachCareFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: ['*'],
      }),
    )
    relayFn.addToRolePolicy(new iam.PolicyStatement({ actions: ['sns:Publish'], resources: ['*'] }))

    // ---------------------------------------------------------------
    // HTTP API (API Gateway v2) wired 1:1 to docs/API_CONTRACT.md
    // ---------------------------------------------------------------
    const httpApi = new apigwv2.HttpApi(this, 'KavachNightApi', {
      apiName: 'KavachNight API',
      corsPreflight: {
        allowOrigins: ['*'],
        allowHeaders: ['content-type', 'authorization'],
        allowMethods: [
          apigwv2.CorsHttpMethod.GET,
          apigwv2.CorsHttpMethod.POST,
          apigwv2.CorsHttpMethod.PUT,
          apigwv2.CorsHttpMethod.OPTIONS,
        ],
      },
    })

    const jwtIssuer = this.node.tryGetContext('cognitoJwtIssuer') as string | undefined
    const jwtAudience = this.node.tryGetContext('cognitoJwtAudience') as string | undefined
    if ((jwtIssuer && !jwtAudience) || (!jwtIssuer && jwtAudience)) {
      throw new Error('Provide both cognitoJwtIssuer and cognitoJwtAudience CDK context values')
    }
    const voiceAuthorizer = jwtIssuer && jwtAudience
      ? new apigwv2Authorizers.HttpJwtAuthorizer('VoiceJwtAuthorizer', jwtIssuer, {
          jwtAudience: [jwtAudience],
        })
      : undefined
    const apiAuthorizer = voiceAuthorizer

    const integ = (fn: lambda.Function) => new integrations.HttpLambdaIntegration(`${fn.node.id}Integration`, fn)
    const route = (
      path_: string,
      methods: apigwv2.HttpMethod[],
      fn: lambda.Function,
      authorizer?: apigwv2.IHttpRouteAuthorizer,
    ) => httpApi.addRoutes({
      path: path_,
      methods,
      integration: integ(fn),
      authorizer: authorizer ?? apiAuthorizer,
    })

    route('/dashboard/metrics', [apigwv2.HttpMethod.GET], dashboardFn)
    route('/users', [apigwv2.HttpMethod.GET], usersFn)
    route('/users/{id}', [apigwv2.HttpMethod.GET], usersFn)
    route('/users/{id}/profile', [apigwv2.HttpMethod.PUT], usersFn)
    route('/users/{id}/emergency-contacts', [apigwv2.HttpMethod.PUT], usersFn)
    route('/environment/alerts', [apigwv2.HttpMethod.GET], environmentFn)
    route('/environment/{userId}/current', [apigwv2.HttpMethod.GET], environmentFn)
    route('/environment/{userId}/outdoor', [apigwv2.HttpMethod.GET], environmentFn)
    route('/environment/{userId}/anomalies', [apigwv2.HttpMethod.GET], environmentFn)
    route('/environment/{userId}/risk', [apigwv2.HttpMethod.GET], environmentFn)
    route('/environment/{userId}/telemetry', [apigwv2.HttpMethod.POST], environmentFn)
    route('/environment/{userId}', [apigwv2.HttpMethod.GET], environmentFn)
    route('/risk/assessment', [apigwv2.HttpMethod.POST], riskFn)
    route('/incidents', [apigwv2.HttpMethod.GET], incidentsFn)
    route('/incidents/{id}/audit', [apigwv2.HttpMethod.GET], incidentsFn)
    route('/incidents/{id}', [apigwv2.HttpMethod.GET], incidentsFn)
    route('/incidents/{id}/acknowledge', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/{id}/false-alarm', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/{id}/snooze', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/{id}/resolve', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/manual-sos', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/{id}/responder/lookup', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/{id}/responder/accept', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/checkin', [apigwv2.HttpMethod.POST], checkinFn)
    route('/triage/message', [apigwv2.HttpMethod.POST], triageFn)
    route('/triage/voice/sessions', [apigwv2.HttpMethod.POST], voiceFn, voiceAuthorizer)
    route('/triage/voice/sessions/{sessionId}/complete', [apigwv2.HttpMethod.POST], voiceFn, voiceAuthorizer)
    route('/triage/voice/sessions/{sessionId}', [apigwv2.HttpMethod.GET], voiceFn, voiceAuthorizer)
    route('/reports', [apigwv2.HttpMethod.GET], reportsFn)
    route('/reports/{id}', [apigwv2.HttpMethod.GET], reportsFn)
    route('/notifications/{userId}/preferences', [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PUT], notificationsFn)
    route('/settings/{userId}/monitoring', [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PUT], settingsFn)
    route('/care/{userId}/generate', [apigwv2.HttpMethod.POST], kavachCareFn)
    route('/care/{userId}/latest', [apigwv2.HttpMethod.GET], kavachCareFn)
    route('/care/{userId}/history', [apigwv2.HttpMethod.GET], kavachCareFn)
    route('/care/{userId}/reports/{id}', [apigwv2.HttpMethod.GET], kavachCareFn)
    route('/care/{userId}/reports/{id}/actions/{actionId}', [apigwv2.HttpMethod.PUT], kavachCareFn)
    route('/signals', [apigwv2.HttpMethod.POST], signalsFn)
    route('/relay/responders', [apigwv2.HttpMethod.GET], relayFn)
    route('/relay/nearby', [apigwv2.HttpMethod.GET], relayFn)
    route('/relay/incidents/{incidentId}/dispatches', [apigwv2.HttpMethod.GET], relayFn)
    route('/relay/dispatches/{id}/verify', [apigwv2.HttpMethod.POST], relayFn)
    route('/relay/dispatches/{id}/acknowledge', [apigwv2.HttpMethod.POST], relayFn)
    route('/route/clinics', [apigwv2.HttpMethod.GET], routeFn)
    route('/route/nearest', [apigwv2.HttpMethod.GET], routeFn)
    route('/route/incidents/{incidentId}/brief', [apigwv2.HttpMethod.POST], routeFn)

    // ---------------------------------------------------------------
    // Escalation ladder (Step Functions)
    // ---------------------------------------------------------------
    const sendCheckInFn = makeFn('SendCheckInFn', 'handlers/escalation.ts', 'sendCheckInTask')
    const evaluateResponseFn = makeFn('EvaluateResponseFn', 'handlers/escalation.ts', 'evaluateResponseTask')
    const level1Fn = makeFn('Level1ActionFn', 'handlers/escalation.ts', 'level1ActionTask')
    const level2Fn = makeFn('Level2EscalateFn', 'handlers/escalation.ts', 'level2EscalateTask', {
      REPORTS_BUCKET: reportsBucket.bucketName,
      AUDIT_BUCKET: auditBucket.bucketName,
    })

    for (const fn of [sendCheckInFn, evaluateResponseFn, level1Fn, level2Fn]) {
      for (const table of tables) table.grantReadWriteData(fn)
    }
    reportsBucket.grantReadWrite(level2Fn)
    auditBucket.grantReadWrite(level1Fn)
    auditBucket.grantReadWrite(level2Fn)
    for (const fn of [level1Fn, level2Fn]) {
      fn.addToRolePolicy(new iam.PolicyStatement({ actions: ['sns:Publish', 'ses:SendEmail'], resources: ['*'] }))
    }

    // Shared retry policy: transient Lambda/DynamoDB errors get 3 retries
    // with backoff before the workflow gives up and fails loudly, instead of
    // either hanging forever or silently dropping an escalation step.
    const withRetry = (task: tasks.LambdaInvoke) =>
      task.addRetry({ errors: ['States.ALL'], maxAttempts: 3, interval: Duration.seconds(10), backoffRate: 2 })

    const sendCheckIn = withRetry(
      new tasks.LambdaInvoke(this, 'SendCheckIn', { lambdaFunction: sendCheckInFn, outputPath: '$.Payload' }),
    )

    const waitForSla = new sfn.Wait(this, 'WaitForSlaWindow', {
      time: sfn.WaitTime.secondsPath('$.slaSeconds'),
    })

    const evaluateResponse = withRetry(
      new tasks.LambdaInvoke(this, 'EvaluateResponse', { lambdaFunction: evaluateResponseFn, outputPath: '$.Payload' }),
    )

    const level1Action = withRetry(
      new tasks.LambdaInvoke(this, 'Level1Action', { lambdaFunction: level1Fn, outputPath: '$.Payload' }),
    )

    const level2Escalate = withRetry(
      new tasks.LambdaInvoke(this, 'Level2Escalate', { lambdaFunction: level2Fn, outputPath: '$.Payload' }),
    )

    const resolvedSafely = new sfn.Succeed(this, 'ResolvedSafely')
    const aborted = new sfn.Succeed(this, 'AbortedByCaregiverOverride')

    // Re-entrant evaluation loop needs its own Lambda-invoke instance per
    // call site: a Step Functions state (and therefore a construct) can only
    // have one outgoing `.next`, so the second evaluateResponse call after
    // Level 1 is a separate task rather than reusing the first one.
    const evaluateResponseAfterLevel1 = withRetry(
      new tasks.LambdaInvoke(this, 'EvaluateResponseAfterLevel1', {
        lambdaFunction: evaluateResponseFn,
        outputPath: '$.Payload',
      }),
    )

    level2Escalate.next(new sfn.Succeed(this, 'EscalatedToLevel2'))

    const level1ThenWaitAgain = level1Action.next(
      new sfn.Wait(this, 'WaitAfterLevel1', { time: sfn.WaitTime.duration(Duration.minutes(10)) }).next(
        evaluateResponseAfterLevel1.next(
          new sfn.Choice(this, 'StillUnresponsiveAfterLevel1')
            .when(sfn.Condition.stringEquals('$.outcome', 'safe'), resolvedSafely)
            .when(sfn.Condition.stringEquals('$.outcome', 'aborted'), aborted)
            .otherwise(level2Escalate),
        ),
      ),
    )

    const escalationChoice = new sfn.Choice(this, 'EscalationDecision')
      .when(sfn.Condition.stringEquals('$.outcome', 'safe'), resolvedSafely)
      .when(sfn.Condition.stringEquals('$.outcome', 'aborted'), aborted)
      .when(sfn.Condition.stringEquals('$.outcome', 'critical'), level2Escalate)
      .otherwise(level1ThenWaitAgain)

    const standardEscalation = sendCheckIn.next(waitForSla).next(evaluateResponse).next(escalationChoice)
    const definition = new sfn.Choice(this, 'UrgentVoiceHelpDecision')
      .when(
        sfn.Condition.and(
          sfn.Condition.isPresent('$.urgentHelpRequested'),
          sfn.Condition.booleanEquals('$.urgentHelpRequested', true),
        ),
        level2Escalate,
      )
      .otherwise(standardEscalation)

    const escalationStateMachine = new sfn.StateMachine(this, 'EscalationStateMachine', {
      stateMachineName: 'KavachNight-EscalationLadder',
      definitionBody: sfn.DefinitionBody.fromChainable(definition),
      timeout: Duration.hours(6),
    })
    escalationStateMachine.grantStartExecution(voiceFn)
    voiceFn.addEnvironment('ESCALATION_STATE_MACHINE_ARN', escalationStateMachine.stateMachineArn)

    // ---------------------------------------------------------------
    // Silent Watchdog & Anomaly Fusion (EventBridge -> Lambda)
    // ---------------------------------------------------------------
    const watchdogFn = makeFn('WatchdogFn', 'handlers/watchdog.ts', 'handler', {
      ESCALATION_STATE_MACHINE_ARN: escalationStateMachine.stateMachineArn,
    })
    for (const table of tables) table.grantReadWriteData(watchdogFn)
    escalationStateMachine.grantStartExecution(watchdogFn)

    new events.Rule(this, 'WatchdogSchedule', {
      ruleName: 'KavachNight-OvernightWatchdog',
      schedule: events.Schedule.rate(Duration.minutes(5)),
      targets: [new targets.LambdaFunction(watchdogFn)],
      description: 'Fuses cold-wave/AQI telemetry with check-in state every 5 minutes, 24x7 (cheapest correct option on EventBridge rate expressions).',
    })

    reportsBucket.grantReadWrite(kavachCareFn)

    new events.Rule(this, 'KavachCareSchedule', {
      ruleName: 'KavachNight-MorningCareAudit',
      schedule: events.Schedule.rate(Duration.hours(1)),
      targets: [new targets.LambdaFunction(kavachCareFn)],
      description: 'Checks individual user local morning schedules hourly and generates idempotent KavachCare reports.',
    })

    // Morning safety audit: a daily digest at 06:30 IST (01:00 UTC) once the
    // overnight cold-wave window closes. Distinct from KavachCareSchedule
    // above: this is a deterministic unresolved-incident digest, not an AI
    // audit report.
    const morningAuditFn = makeFn('MorningAuditFn', 'handlers/morningAudit.ts')
    for (const table of tables) table.grantReadWriteData(morningAuditFn)
    morningAuditFn.addToRolePolicy(new iam.PolicyStatement({ actions: ['sns:Publish', 'ses:SendEmail'], resources: ['*'] }))

    new events.Rule(this, 'MorningAuditSchedule', {
      ruleName: 'KavachNight-MorningSafetyAudit',
      schedule: events.Schedule.cron({ minute: '0', hour: '1' }),
      targets: [new targets.LambdaFunction(morningAuditFn)],
      description: 'Daily digest (01:00 UTC / 06:30 IST) of any incidents left unresolved from overnight.',
    })
  }
}
