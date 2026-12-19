#!/usr/bin/env node
import { App } from 'aws-cdk-lib'
import { KavachNightStack } from '../lib/kavachnight-stack'

const app = new App()

new KavachNightStack(app, 'KavachNightStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION ?? 'ap-south-1',
  },
  description: 'WinterSafe-3AM / KavachNight: autonomous cold-wave and night-shift incident guardian.',
})
