export function openAdvantageShop(trigger, runner, playerId) {
  const page = trigger.ownerDocument;
  const dialog = page.createElement('dialog');
  dialog.className = 'surface-card setup-dialog';
  dialog.setAttribute('aria-labelledby', 'advantage-dialog-title');
  dialog.innerHTML = `
    <header class="chooser-header">
      <h2 id="advantage-dialog-title">Optional advantages</h2>
      <button type="button" class="btn btn-sm" data-close>Close</button>
    </header>
    <p>Optional advantages give you a slight unfair edge.</p>
    <p data-balance role="status"></p>
    <div data-offers></div>
    <div data-receipts></div>
    <p role="alert" data-purchase-error hidden></p>`;

  function refresh() {
    const shop = runner.getAdvantageShop(playerId);
    if (!shop) { dialog.close(); return; }
    dialog.querySelector('[data-balance]').textContent = `${shop.balance} Pieces left for this match`;
    const offerList = dialog.querySelector('[data-offers]');
    offerList.replaceChildren();
    for (const offer of shop.offers) {
      const section = page.createElement('section');
      section.className = 'surface-card';
      const button = page.createElement('button');
      button.className = 'btn btn-sm';
      button.textContent = `${offer.label} · ${offer.cost} ${offer.cost === 1 ? 'Piece' : 'Pieces'}`;
      button.dataset.advantage = offer.id;
      button.disabled = offer.cost > shop.balance;
      button.addEventListener('click', () => {
        const errorText = dialog.querySelector('[data-purchase-error]');
        errorText.hidden = true;
        try {
          runner.buyAdvantage(playerId, offer.id);
          const repeated = offerList.querySelector(`[data-advantage="${offer.id}"]:enabled`);
          (repeated || dialog.querySelector('[data-close]')).focus();
        } catch (error) {
          errorText.textContent = error.message;
          errorText.hidden = false;
        }
      });
      const detail = page.createElement('p');
      detail.textContent = offer.detail;
      section.append(button, detail);
      offerList.append(section);
    }
    if (!shop.offers.length) offerList.textContent = 'Purchases open on your turn.';

    const receipts = dialog.querySelector('[data-receipts]');
    receipts.replaceChildren();
    if (shop.receipts.length) {
      const heading = page.createElement('h3');
      heading.textContent = 'Your purchases';
      const list = page.createElement('ul');
      for (const { label, cost, clue } of shop.receipts) {
        const item = page.createElement('li');
        item.textContent = `${label} · −${cost}${clue ? ` · ${clue}` : ''}`;
        list.append(item);
      }
      receipts.append(heading, list);
    }
  }

  const unsubscribe = runner.subscribe(refresh);
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    unsubscribe();
    dialog.remove();
    (page.getElementById(trigger.id) || trigger).focus({ preventScroll: true });
  }, { once: true });
  page.body.append(dialog);
  dialog.showModal();
  refresh();
}
