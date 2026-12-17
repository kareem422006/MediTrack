export const MOCK_SIGNUP_SUCCESS = {
  message: 'Account created. Please confirm your email.',
};

export const MOCK_SIGNUP_CONFLICT_BOTH = {
  code: 'UNIQUE_CONSTRAINT_VIOLATION',
  message: 'One or more fields are already in use.',
  conflicts: [
    {
      field: 'username',
      code: 'USERNAME_TAKEN',
      message: 'This username is already taken. Please choose another.',
    },
    {
      field: 'email',
      code: 'EMAIL_EXISTS',
      message: 'An account with this email already exists.',
    },
  ],
};

export const MOCK_SIGNUP_RATE_LIMIT = {
  code: 'RATE_LIMITED',
  message: 'Too many attempts. Please wait a moment before trying again.',
};

export const MOCK_LOGIN_SUCCESS = {
  accessToken: 'mock.jwt.token',
  accessExpiresAt: '2026-12-16T23:59:59Z',
};

export const MOCK_LOGIN_INVALID = {
  code: 'INVALID_CREDENTIALS',
  message: 'Invalid username or password',
};
