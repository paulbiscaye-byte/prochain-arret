// Parcours de bout en bout sur un écran de 360 × 740 (roadmap, T3.4) : le site construit,
// comme en ligne. Les réponses sont données « à l'aveugle » : le test vérifie qu'une partie va
// jusqu'au bout, pas le contenu des questions (couvert par les tests unitaires).
import { expect, test, type Page } from '@playwright/test';

/** Ouvre un jeu depuis l'accueil, règle le mode de réponse, puis « Jouer ». */
async function launch(
  page: Page,
  game: 'Terminus' | 'Correspondances' | 'Quiz express',
  mode: 'Choix' | 'Saisie',
) {
  await page.getByRole('button', { name: new RegExp(`^${game}`) }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('group', { name: 'Réponses' }).getByRole('button', { name: mode }).click();
  await sheet.getByRole('button', { name: 'Jouer' }).click();
  await expect(quizBar(page)).toBeVisible();
}

/** La barre du quiz : présente seulement pendant une partie (l'accueil a aussi un titre). */
const quizBar = (page: Page) => page.getByRole('button', { name: 'Quitter la partie' });

const nextButton = (page: Page) =>
  page.getByRole('button', { name: /^(Question suivante|Voir le résultat)$/ });

/** Répond à la question affichée, sans chercher la bonne réponse. */
async function answer(page: Page) {
  const field = page.getByRole('textbox', { name: 'Ta réponse' });
  if (await field.isVisible()) {
    // Une entrée inconnue ne compte pas comme une erreur : le bandeau le dit, puis on passe.
    await field.fill('zzzz');
    await field.press('Enter');
    await expect(page.getByText(/inconnue/i)).toBeVisible();
    await page.getByRole('button', { name: 'Passer' }).first().click();
    return;
  }
  const options = page.locator(
    '[aria-label="Propositions"] button, [aria-label="Lignes à choisir"] button:not([aria-disabled="true"])',
  );
  const validate = page.getByRole('button', { name: /^Valider/ });
  const count = await options.count();
  for (let i = 0; i < count; i++) {
    if (await nextButton(page).isVisible()) return; // réponse partie au toucher
    if ((await validate.isVisible()) && (await validate.isEnabled())) break;
    await options.nth(i).click();
  }
  if (await validate.isVisible()) await validate.click();
}

/** Joue les 10 questions, puis « Voir le résultat ». */
async function playToEnd(page: Page) {
  for (let q = 1; q <= 10; q++) {
    await answer(page);
    const next = nextButton(page);
    await expect(next).toBeVisible();
    const last = (await next.textContent()) === 'Voir le résultat';
    expect(last).toBe(q === 10);
    await next.click();
    if (last) break;
  }
  await expect(page.getByRole('heading', { level: 1, name: /\/ 10/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rejouer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Partager' })).toBeVisible();
}

/** Rien ne dépasse de l'écran en largeur. */
async function expectNoHorizontalOverflow(page: Page) {
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(360);
}

test('partie complète de Terminus en Choix, puis Rejouer', async ({ page }) => {
  await page.goto('/');
  await launch(page, 'Terminus', 'Choix');
  await expectNoHorizontalOverflow(page);
  await playToEnd(page);
  await expectNoHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Rejouer' }).click();
  await expect(quizBar(page)).toBeVisible();
  await expect(page.getByText('Question 1 sur 10.')).toBeAttached();
});

test('partie complète de Correspondances en Saisie, puis Accueil', async ({ page }) => {
  await page.goto('/');
  await launch(page, 'Correspondances', 'Saisie');
  await playToEnd(page);
  await page.getByRole('button', { name: 'Accueil' }).click();
  await expect(page).toHaveURL(/\/$/);
  // La partie est enregistrée (le record, lui, demande un score au-dessus de 0).
  const played = await page.evaluate(() => {
    const saved = localStorage.getItem('prochain-arret');
    return saved ? (JSON.parse(saved).state.progress.played as number) : 0;
  });
  expect(played).toBe(1);
});

test('une partie fonctionne en mode avion', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  // Deuxième visite : le service worker sert désormais la page.
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('button', { name: /^Terminus/ })).toBeVisible();
  await launch(page, 'Terminus', 'Choix');
  await playToEnd(page);
});

test('Quiz express : le chrono reste juste quand l’appli passe en arrière-plan', async ({
  page,
}) => {
  // Une horloge simulée : on la fait avancer sans attendre une vraie minute.
  await page.clock.install();
  await page.goto('/');
  await launch(page, 'Quiz express', 'Choix');
  await expect(page.getByText(/^60\s?s/)).toBeVisible();
  // Une réponse à l'aveugle : des propositions jusqu'à ce que « Valider » s'active (ou
  // qu'une seule suffise). En Saisie, il n'y a pas de proposition : « Passer ».
  const options = page.locator(
    '[aria-label="Propositions"] button, [aria-label="Lignes à choisir"] button',
  );
  const validate = page.getByRole('button', { name: /^Valider/ });
  if ((await options.count()) === 0) await page.getByRole('button', { name: 'Passer' }).click();
  for (let i = 0; i < (await options.count()); i++) {
    await options.nth(i).click();
    if (!(await validate.isVisible())) break; // réponse partie au toucher
    if (await validate.isEnabled()) {
      await validate.click();
      break;
    }
  }
  // L'appli « dort » 40 s (l'horloge saute d'un coup, comme au retour d'arrière-plan).
  await page.clock.fastForward(40_000);
  await expect(page.getByText(/^20\s?s/)).toBeVisible();
  await page.clock.fastForward(25_000);
  await expect(page.getByRole('heading', { level: 1, name: /bonnes? réponses?/ })).toBeVisible();
  // Le récapitulatif liste chaque question répondue, avec son résultat.
  await expect(page.getByRole('heading', { name: 'Tes réponses' })).toBeVisible();
  await expect(page.locator('.results__item').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

/**
 * Note, dans la page, l'heure à laquelle `selector` apparaît (en ms depuis le chargement), sans
 * compter le temps que met Playwright à regarder la page.
 */
function watchFor(selector: string) {
  const w = window as unknown as Record<string, number>;
  const seen = () => {
    if (!w[selector] && document.querySelector(selector)) w[selector] = performance.now();
  };
  new MutationObserver(seen).observe(document, { childList: true, subtree: true });
}

test('budgets de temps : premier affichage en 4G et démarrage d’une partie', async ({ page }) => {
  const shownAt = (selector: string) =>
    page.evaluate((s) => (window as unknown as Record<string, number>)[s], selector);

  // Réseau 4G lent (réglage « Slow 4G » de Lighthouse), premier chargement sans cache.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await page.addInitScript(watchFor, '.game-card');
  await page.goto('/');
  await expect(page.getByRole('button', { name: /^Terminus/ })).toBeVisible();
  const firstDisplay = await shownAt('.game-card');
  console.log(`Premier affichage en 4G : ${Math.round(firstDisplay)} ms (budget 2 000 ms)`);
  expect(firstDisplay).toBeLessThan(2000);

  // Démarrage d'une partie : du toucher sur « Jouer » à la première question affichée.
  await page.getByRole('button', { name: /^Terminus/ }).click();
  const play = page.getByRole('dialog').getByRole('button', { name: 'Jouer' });
  await expect(play).toBeVisible();
  await page.evaluate(watchFor, '.quiz-bar');
  const start = await play.evaluate((button) => {
    const t0 = performance.now();
    (button as HTMLButtonElement).click();
    return t0;
  });
  await expect(quizBar(page)).toBeVisible();
  const startTime = (await shownAt('.quiz-bar')) - start;
  console.log(`Démarrage d’une partie : ${Math.round(startTime)} ms (budget 300 ms)`);
  expect(startTime).toBeLessThan(300);
});

test.describe('animations réduites', () => {
  test.use({ reducedMotion: 'reduce' });

  test('aucune animation quand le téléphone le demande', async ({ page }) => {
    await page.goto('/');
    await launch(page, 'Terminus', 'Choix');
    for (let q = 0; q < 3; q++) {
      await answer(page);
      await expect(nextButton(page)).toBeVisible();
      expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
      await nextButton(page).click();
    }
  });
});
