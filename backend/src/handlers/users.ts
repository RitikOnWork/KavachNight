import type { APIGatewayProxyEventV2, APIGatewayProxyResultV2 } from 'aws-lambda'
import { parseBody, Router } from '../shared/http'
import { getUser, listUsers, updateEmergencyContacts, updateProfile } from '../services/userService'
import type { EmergencyContactSettings, ProfileSettings } from '../models/types'
import { requireCaregiverOrAdmin, requireUserAccess } from '../shared/http'

const router = new Router()
  .add('GET', '/users', (event) => { requireCaregiverOrAdmin(event); return listUsers() })
  .add('GET', '/users/{id}', (event, params) => { requireUserAccess(event, params.id); return getUser(params.id) })
  .add('PUT', '/users/{id}/profile', (event, params) => {
    requireUserAccess(event, params.id)
    return updateProfile(params.id, parseBody<ProfileSettings>(event))
  })
  .add('PUT', '/users/{id}/emergency-contacts', (event, params) => {
    requireUserAccess(event, params.id)
    return updateEmergencyContacts(params.id, parseBody<{ contacts: EmergencyContactSettings[] }>(event).contacts)
  })

export const handler = (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyResultV2> => router.dispatch(event)
