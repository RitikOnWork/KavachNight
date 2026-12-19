import * as path from 'node:path'
import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib'
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2'
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations'
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb'
import * as events from 'aws-cdk-lib/aws-events'
import * as targets from 'aws-cdk-lib/aws-events-targets'
import * as iam from 'aws-cdk-lib/aws-iam'
import * as lambdaNode from 'aws-cdk-lib/aws-lambda-nodejs'
import * as lambda from 'aws-cdk-lib/aws-lambda'
import * as s3 from 'aws-cdk-lib/aws-s3'
import * as sfn from 'aws-cdk-lib/aws-stepfunctions'
import * as tasks from 'aws-cdk-lib/aws-stepfunctions-tasks'
import type { Construct } from 'constructs'

const SRC = path.join(__dirname, '..', '..', 'src')

export class KavachNightStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props)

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

    const settingsTable = new dynamodb.Table(this, 'SettingsTable', {
      tableName: 'KavachNight-Settings',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'sk', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    })

    const reportsBucket = new s3.Bucket(this, 'ReportsBucket', {
      bucketName: `kavachnight-reports-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.RETAIN,
    })

    const auditBucket = new s3.Bucket(this, 'AuditBucket', {
      bucketName: `kavachnight-audit-trail-${this.account}-${this.region}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.RETAIN,
      objectLockEnabled: true, // append-only audit trail
    })

    const tables = [
      usersTable,
      incidentsTable,
      environmentTable,
      environmentAlertsTable,
      checkInsTable,
      triageTable,
      reportsTable,
      settingsTable,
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
      REPORTS_BUCKET: reportsBucket.bucketName,
      AUDIT_BUCKET: auditBucket.bucketName,
    }

    // ---------------------------------------------------------------
    // Helper to define a Node Lambda with shared bundling settings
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
    })
    const reportsFn = makeFn('ReportsFn', 'handlers/reports.ts')
    const notificationsFn = makeFn('NotificationsFn', 'handlers/notifications.ts')
    const settingsFn = makeFn('SettingsFn', 'handlers/settings.ts')

    for (const table of tables) {
      for (const fn of [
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
      ]) {
        table.grantReadWriteData(fn)
      }
    }
    reportsBucket.grantReadWrite(reportsFn)
    reportsBucket.grantReadWrite(incidentsFn)
    auditBucket.grantReadWrite(incidentsFn)
    triageFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ['bedrock:InvokeModel'],
        resources: ['*'],
      }),
    )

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

    const integ = (fn: lambda.Function) => new integrations.HttpLambdaIntegration(`${fn.node.id}Integration`, fn)
    const route = (path_: string, methods: apigwv2.HttpMethod[], fn: lambda.Function) =>
      httpApi.addRoutes({ path: path_, methods, integration: integ(fn) })

    route('/dashboard/metrics', [apigwv2.HttpMethod.GET], dashboardFn)
    route('/users', [apigwv2.HttpMethod.GET], usersFn)
    route('/users/{id}', [apigwv2.HttpMethod.GET], usersFn)
    route('/users/{id}/profile', [apigwv2.HttpMethod.PUT], usersFn)
    route('/users/{id}/emergency-contacts', [apigwv2.HttpMethod.PUT], usersFn)
    route('/environment/alerts', [apigwv2.HttpMethod.GET], environmentFn)
    route('/environment/{userId}', [apigwv2.HttpMethod.GET], environmentFn)
    route('/risk/assessment', [apigwv2.HttpMethod.POST], riskFn)
    route('/incidents', [apigwv2.HttpMethod.GET], incidentsFn)
    route('/incidents/{id}', [apigwv2.HttpMethod.GET], incidentsFn)
    route('/incidents/{id}/acknowledge', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/{id}/false-alarm', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/{id}/snooze', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/incidents/{id}/resolve', [apigwv2.HttpMethod.POST], incidentsFn)
    route('/checkin', [apigwv2.HttpMethod.POST], checkinFn)
    route('/triage/message', [apigwv2.HttpMethod.POST], triageFn)
    route('/reports', [apigwv2.HttpMethod.GET], reportsFn)
    route('/reports/{id}', [apigwv2.HttpMethod.GET], reportsFn)
    route('/notifications/{userId}/preferences', [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PUT], notificationsFn)
    route('/settings/{userId}/monitoring', [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PUT], settingsFn)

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
      fn.addToRolePolicy(new iam.PolicyStatement({ actions: ['sns:Publish'], resources: ['*'] }))
    }

    const sendCheckIn = new tasks.LambdaInvoke(this, 'SendCheckIn', {
      lambdaFunction: sendCheckInFn,
      outputPath: '$.Payload',
    })

    const waitForSla = new sfn.Wait(this, 'WaitForSlaWindow', {
      time: sfn.WaitTime.secondsPath('$.slaSeconds'),
    })

    const evaluateResponse = new tasks.LambdaInvoke(this, 'EvaluateResponse', {
      lambdaFunction: evaluateResponseFn,
      outputPath: '$.Payload',
    })

    const level1Action = new tasks.LambdaInvoke(this, 'Level1Action', {
      lambdaFunction: level1Fn,
      outputPath: '$.Payload',
    })

    const level2Escalate = new tasks.LambdaInvoke(this, 'Level2Escalate', {
      lambdaFunction: level2Fn,
      outputPath: '$.Payload',
    })

    const resolvedSafely = new sfn.Succeed(this, 'ResolvedSafely')
    const aborted = new sfn.Succeed(this, 'AbortedByCaregiverOverride')

    // Re-entrant evaluation loop needs its own Lambda-invoke instance per
    // call site: a Step Functions state (and therefore a construct) can only
    // have one outgoing `.next`, so the second evaluateResponse call after
    // Level 1 is a separate task rather than reusing the first one.
    const evaluateResponseAfterLevel1 = new tasks.LambdaInvoke(this, 'EvaluateResponseAfterLevel1', {
      lambdaFunction: evaluateResponseFn,
      outputPath: '$.Payload',
    })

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

    const definition = sendCheckIn.next(waitForSla).next(evaluateResponse).next(escalationChoice)

    const escalationStateMachine = new sfn.StateMachine(this, 'EscalationStateMachine', {
      stateMachineName: 'KavachNight-EscalationLadder',
      definitionBody: sfn.DefinitionBody.fromChainable(definition),
      timeout: Duration.hours(6),
    })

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
  }
}
