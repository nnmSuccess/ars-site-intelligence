import {test,expect} from '@playwright/test';

test('eight-character account creation, password change and subsequent login work',async({page},info)=>{
  const email=`password-${info.project.name}@ars.test`;
  const initial='Test8!ab', replacement='Next8!cd';
  const signIn=async(account,password)=>{
    await page.locator('#auth-email').fill(account);
    await page.locator('#auth-password').fill(password);
    await page.locator('#login-submit').click();
    await expect(page.locator('#auth-screen')).toBeHidden();
  };
  await page.goto('/dashboard?view=camera');
  await signIn('browser@ars.test','browser-test-only-password-432!');
  await page.locator('#manage-users').click();
  await expect(page.locator('#account-form [name="password"]')).toHaveAttribute('minlength','8');
  await page.locator('#account-form [name="email"]').fill(email);
  await page.locator('#account-form [name="password"]').fill(initial);
  await page.locator('#account-form button').click();
  await expect(page.locator('#account-error')).toHaveText('Account created.');
  await page.locator('#accounts-close').click();
  await page.locator('#logout').click();
  await signIn(email,initial);
  await page.locator('#change-password').click();
  await expect(page.locator('#password-form [name="newPassword"]')).toHaveAttribute('minlength','8');
  await page.locator('#password-form [name="currentPassword"]').fill(initial);
  await page.locator('#password-form [name="newPassword"]').fill(replacement);
  await page.locator('#password-form button').click();
  await expect(page.locator('#auth-screen')).toBeVisible();
  await signIn(email,replacement);
  await expect(page.locator('#session-user')).toContainText(email);
});
