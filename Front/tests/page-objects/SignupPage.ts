import type { Locator, Page } from '@playwright/test';

export class SignupPage {
  readonly page: Page;
  readonly form: Locator;
  readonly submitBtn: Locator;
  readonly usernameInput: Locator;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly usernameError: Locator;
  readonly emailError: Locator;
  readonly passwordError: Locator;
  readonly formError: Locator;
  readonly passwordChecklist: Locator;

  constructor(page: Page) {
    this.page = page;
    this.form = page.getByTestId('signup-form');
    this.submitBtn = page.getByTestId('signup-submit-btn');
    this.usernameInput = page.getByTestId('input-username');
    this.emailInput = page.getByTestId('input-email');
    this.passwordInput = page.getByTestId('input-password');
    this.usernameError = page.getByTestId('error-username');
    this.emailError = page.getByTestId('error-email');
    this.passwordError = page.getByTestId('error-password');
    this.formError = page.getByTestId('signup-form-error');
    this.passwordChecklist = page.getByTestId('password-checklist');
  }

  async goto(): Promise<void> {
    await this.page.goto('/signup');
  }
}
