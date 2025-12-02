describe('Assignments Screen', () => {
  beforeAll(async () => {
    await device.launchApp({newInstance: true});
    if (testHelpers?.login) {
      await testHelpers.login();
    }
  });

  beforeEach(async () => {
    await element(by.id('assignments-tab')).tap();
    await expect(element(by.id('assignments-screen'))).toBeVisible();
  });

  it('shows my assignments list', async () => {
    await expect(element(by.id('assignments-list'))).toBeVisible();
  });

  it('switches to open assignments', async () => {
    await element(by.id('assignments-tab-open')).tap();
    await expect(element(by.id('assignments-list'))).toBeVisible();
  });

  it('opens assignment workflow when tapping an item', async () => {
    await waitFor(element(by.id('assignment-item')))
      .toBeVisible()
      .withTimeout(10000);

    await element(by.id('assignment-item')).atIndex(0).tap();
    await expect(element(by.id('assignment-workflow-screen'))).toBeVisible();
  });
});
