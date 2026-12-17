import { expect, test } from '../fixtures/test-base';
import {
  MOCK_LOGIN_INVALID,
  MOCK_LOGIN_SUCCESS,
  MOCK_SIGNUP_CONFLICT_BOTH,
  MOCK_SIGNUP_RATE_LIMIT,
  MOCK_SIGNUP_SUCCESS,
} from '../mocks/auth';
import { SignupPage } from '../page-objects/SignupPage';

test.describe('Forms and validation', () => {
  test('REQ-FRM-001: empty submit shows 3 required labels and focuses username', async ({
    page,
  }) => {
    const signup = new SignupPage(page);
    await signup.goto();

    await signup.submitBtn.click();

    await expect(signup.usernameError).toContainText('Username is required');
    await expect(signup.emailError).toContainText('Email address is required');
    await expect(signup.passwordError).toContainText('Password is required');
    await expect(signup.usernameInput).toBeFocused();
  });

  test('REQ-FRM-002: 409 conflict shows field errors, preserves values, and focuses first conflict', async ({
    page,
  }) => {
    await page.route('**/api/v1/auth/signup', async (route) => {
      await route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_SIGNUP_CONFLICT_BOTH),
      });
    });

    const signup = new SignupPage(page);
    await signup.goto();

    await signup.usernameInput.fill('dr.sara');
    await signup.emailInput.fill('kareem422006mf@gmail.com');
    await signup.passwordInput.fill('MediTrack!2026');
    await signup.submitBtn.click();

    await expect(signup.usernameError).toContainText(
      'This username is already taken. Please choose another.',
    );
    await expect(signup.emailError).toHaveText(
      'An account with this email already exists.',
    );
    await expect(signup.usernameInput).toHaveValue('dr.sara');
    await expect(signup.emailInput).toHaveValue('kareem422006mf@gmail.com');
    await expect(signup.usernameInput).toBeFocused();

    await page.getByRole('button', { name: 'Sign in instead' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('input-login-identifier')).toHaveValue(
      'kareem422006mf@gmail.com',
    );
  });

  test('REQ-FRM-003: password checklist sits below password input with no heading or label', async ({
    page,
  }) => {
    const signup = new SignupPage(page);
    await signup.goto();

    await expect(signup.passwordChecklist).toBeVisible();
    await expect(signup.passwordChecklist.getByRole('heading')).toHaveCount(0);

    const inputBox = await signup.passwordInput.boundingBox();
    const listBox = await signup.passwordChecklist.boundingBox();
    expect(inputBox).not.toBeNull();
    expect(listBox).not.toBeNull();
    expect(listBox!.y).toBeGreaterThanOrEqual(inputBox!.y + inputBox!.height);
  });

  test('REQ-FRM-004: checklist circles turn rgb(22, 163, 74) and revert when digit removed', async ({
    page,
  }) => {
    const signup = new SignupPage(page);
    await signup.goto();

    await signup.passwordInput.fill('MediTrack!2026');

    const numberCircle = page.getByTestId('pwd-circle-number');
    await expect(numberCircle).toHaveAttribute('data-met', 'true');
    await expect(numberCircle).toHaveCSS('background-color', 'rgb(22, 163, 74)');

    await signup.passwordInput.fill('MediTrack!');
    await expect(numberCircle).toHaveAttribute('data-met', 'false');
    await expect(numberCircle).not.toHaveCSS('background-color', 'rgb(22, 163, 74)');
  });

  test('REQ-FRM-006: double-click submit disables button immediately and sends exactly one POST', async ({
    page,
    holdJsonRoute,
  }) => {
    let postCount = 0;
    let releasePost!: () => void;
    const gate = new Promise<void>((resolve) => {
      releasePost = resolve;
    });

    await page.route('**/api/v1/auth/signup', async (route) => {
      postCount += 1;
      await gate;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_SIGNUP_SUCCESS),
      });
    });
    void holdJsonRoute;

    const signup = new SignupPage(page);
    await signup.goto();

    await signup.usernameInput.fill('patient.new');
    await signup.emailInput.fill('patient.new@example.com');
    await signup.passwordInput.fill('MediTrack!2026');

    await signup.submitBtn.dblclick();
    await expect(signup.submitBtn).toBeDisabled();
    expect(postCount).toBe(1);

    releasePost();
    await expect(signup.submitBtn).toBeEnabled();
  });

  test('REQ-FRM-002b: 429 rate limit shows calm retry message', async ({ page }) => {
    await page.route('**/api/v1/auth/signup', async (route) => {
      await route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_SIGNUP_RATE_LIMIT),
      });
    });

    const signup = new SignupPage(page);
    await signup.goto();

    await signup.usernameInput.fill('patient.new');
    await signup.emailInput.fill('patient.new@example.com');
    await signup.passwordInput.fill('MediTrack!2026');
    await signup.submitBtn.click();

    await expect(signup.formError).toContainText(
      'Too many attempts. Please wait a moment before trying again.',
    );
  });

  test('REQ-FRM-005: login validates required fields, shows generic error on 401, succeeds on 200, and has no checklist', async ({
    page,
  }) => {
    await page.goto('/login');

    await expect(page.getByTestId('password-checklist')).toHaveCount(0);

    await page.getByTestId('login-submit-btn').click();
    await expect(page.getByTestId('error-login-identifier')).toHaveText(
      'Username is required',
    );
    await expect(page.getByTestId('error-login-password')).toHaveText(
      'Password is required',
    );

    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_LOGIN_INVALID),
      });
    });

    await page.getByTestId('input-login-identifier').fill('patient.user');
    await page.getByTestId('input-login-password').fill('WrongPass!1');
    await page.getByTestId('login-submit-btn').click();

    await expect(page.getByTestId('login-form-error')).toHaveText(
      'Invalid username or password',
    );

    await page.route('**/api/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_LOGIN_SUCCESS),
      });
    });

    await page.getByTestId('input-login-password').fill('NewPassw0rd!123');
    await page.getByTestId('login-submit-btn').click();

    await expect(page.getByTestId('login-success')).toBeVisible();
  });
});
