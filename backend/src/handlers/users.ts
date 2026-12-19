import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { parseBody, Router } from '../shared/http'
import { getUser, listUsers, updateEmergencyContacts, updateProfile } from '../services/userService'
import type { EmergencyContactSettings, ProfileSettings } from '../models/types'

const router = new Router()
  .add('GET', '/users', () => listUsers())
  .add('GET', '/users/{id}', (_event, params) => getUser(params.id))
  .add('PUT', '/users/{id}/profile', (event, params) =>
    updateProfile(params.id, parseBody<ProfileSettings>(event)),
  )
  .add('PUT', '/users/{id}/emergency-contacts', (event, params) =>
    updateEmergencyContacts(params.id, parseBody<{ contacts: EmergencyContactSettings[] }>(event).contacts),
  )

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
