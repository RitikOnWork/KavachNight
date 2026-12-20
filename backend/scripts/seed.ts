/**
 * Seeds real DynamoDB with demo data so the deployed backend has something
 * to show (dashboard, users, environment history, Kavach Relay responders,
 * KavachRoute clinics) immediately after `cdk deploy`.
 *
 * Run with AWS credentials for the target account:
 *   npm run seed
 */
import { seedDemoData } from './demoData'

seedDemoData()
  .then(() => process.exit(0))
  .catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err)
    process.exit(1)
  })
