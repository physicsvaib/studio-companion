export interface AuthSession {
  authenticated: boolean;
  userId: string;
  displayName: string;
  provider: 'local' | 'oauth' | 'api_key';
  token?: string;
  expiresAt?: number;
}

export interface AuthProvider {
  readonly id: string;
  getSession(): Promise<AuthSession>;
  signIn(): Promise<AuthSession>;
  signOut(): Promise<void>;
  isAuthenticated(): Promise<boolean>;
}

export class LocalNoOpAuthProvider implements AuthProvider {
  readonly id = 'local';

  async getSession(): Promise<AuthSession> {
    return {
      authenticated: true,
      userId: 'local-user',
      displayName: 'Local Workspace User',
      provider: 'local',
    };
  }

  async signIn(): Promise<AuthSession> {
    return this.getSession();
  }

  async signOut(): Promise<void> {
    // Placeholder for future remote/SSO auth integration.
  }

  async isAuthenticated(): Promise<boolean> {
    return true;
  }
}

let activeAuthProvider: AuthProvider = new LocalNoOpAuthProvider();

export function setAuthProvider(provider: AuthProvider): void {
  activeAuthProvider = provider;
}

export function getAuthProvider(): AuthProvider {
  return activeAuthProvider;
}
