export interface CurrentUserResponse {
  name?: string | null;
  groups?: string[];
  permissions?: string[];
}

export interface AuthUser {
  name: string | null;
  admin: boolean;
}

/** OctoPrint permissions the UI looks at. The server checks them again on every request. */
export type Permission =
  | 'CONNECTION' | 'CONTROL' | 'PRINT' | 'SETTINGS' | 'SYSTEM'
  | 'FILES_SELECT' | 'FILES_DOWNLOAD' | 'FILES_UPLOAD' | 'FILES_DELETE'
  | 'PLUGIN_SOFTWAREUPDATE_CHECK' | 'PLUGIN_SOFTWAREUPDATE_UPDATE'
  | 'TIMELAPSE_ADMIN' | 'TIMELAPSE_DELETE' | 'TIMELAPSE_MANAGE_UNRENDERED';
