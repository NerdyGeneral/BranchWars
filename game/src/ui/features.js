const SETUP_FEATURE_IDS = Object.freeze({ facilityExtensionsVersion:'facilityExtensionsPreview', commercialAccountsVersion:'commercialAccountsPreview', financialGroupVersion: 'financialGroupPreview', campaignRulesVersion: 'rivalryPilot', serviceExpansionVersion: 'serviceExpansion',
  managementVersion: 'institutionManagement', customerDemandVersion: 'customerNeeds', workforceVersion: 'specialistWorkforce',
  customerOwnershipVersion: 'householdOwnership', creditPerformanceVersion: 'creditPerformance', segmentDepositsVersion: 'segmentDeposits',
  productProgramsVersion: 'productPrograms', advertisingVersion: 'advertisingPreview', regionalGrowthVersion: 'regionalGrowthPreview',
  relationshipOffersVersion: 'relationshipOffersPreview', onboardingVersion: 'onboardingPreview', featureRulesVersion: 'modularCombinationsPreview' });
let pendingFeatureSelection = null, setupFeatureRevision = 0;
const featureSelectionExpansion = Object.create(null);
function featureSelectionPending() { return pendingFeatureSelection !== null; }
function featureSelectionDescriptors() { return E.CAMPAIGN_FEATURES.filter(feature => feature.visible); }
function modularFeatureSelectionAvailable() {
  return featureSelectionDescriptors().some(feature => feature.field === 'featureRulesVersion' && feature.available === true);
}
function featureSelectionId(field, prefix = '') { return prefix ? prefix + field : SETUP_FEATURE_IDS[field]; }
function readFeatureSelection(container, prefix = '') {
  const source = typeof container === 'string' ? $(container) : container, options = {};
  for (const feature of featureSelectionDescriptors()) {
    const control = source.querySelector ? source.querySelector('#' + featureSelectionId(feature.field, prefix)) : $('#' + featureSelectionId(feature.field, prefix));
    const selected = !!control?.checked;
    if (feature.field === 'featureRulesVersion') { if (selected && modularFeatureSelectionAvailable()) options.featureRulesVersion = 1; }
    else options[feature.field] = selected ? feature.setupVersion : feature.field === 'campaignRulesVersion' ? undefined : 0;
  }
  return options;
}
function readSetupFeatureOptions() {
  const container=$('#setupFeatureOptions'), binding=container._featureSelectionBinding;
  // The committed scalar rules also include underlying systems with no checkbox.
  // Do not reconstruct this edition from only its visible compatibility controls.
  if (!binding) return readFeatureSelection(container);
  // Retain the historical visible-option shape and implicit creation defaults;
  // carry explicitly selected hidden previews instead of dropping their markers.
  return Object.fromEntries(Object.entries(binding.read()).filter(([field,value])=>{
    const def=E.CAMPAIGN_FEATURES.find(x=>x.field===field);
    return def?.visible || def && !def.implicit && value>0;
  }));
}
function featureSelectionSummary(options) {
  const rules = E.campaignRules(options, { context: 'lobby' }), selected = rules.features.filter(feature => feature.visible && feature.enabled);
  return (options.financialGroupVersion ? 'Expanded edition: a connected regional banking simulation with optional Financial Group businesses.' : selected.length ? 'Historical custom rules: ' + selected.length + ' optional systems selected. Existing campaigns keep their rules.' : (options.bankEconomicsVersion===2?'Core edition: banking rivalry with funded deposits, loans and reconciled accounts.':'Core edition: original campaign rules. No optional systems.')) +
    (rules.enabled.includes('campaignRulesVersion') ? ' Regional Rivalry overrides campaign size: six markets.' : ' Campaign size follows the selector.') +
    (rules.valid ? '' : ' Selection needs attention: ' + rules.issues.map(issue => issue.message).join(' '));
}
function renderFeatureSelection(options, settings = {}) {
  const prefix = settings.prefix || '', rules = E.campaignRules(options, { context: 'lobby' }), descriptors = rules.features.filter(feature => feature.visible);
  const row = feature => {
    const id = featureSelectionId(feature.field, prefix), selected = Number(options[feature.field] || 0) > 0;
    const requirements = (feature.requires || []).map(required => E.CAMPAIGN_FEATURES.find(candidate => candidate.field === required.field)?.label || required.field);
    const unavailable = feature.available === false ? feature.disabledReason || 'Unavailable in this engine.' : '';
    const label = feature.label + (feature.field === 'featureRulesVersion' ? ' preview' : '');
    return `<div class="feature-option"><label for="${esc(id)}"><input id="${esc(id)}" type="checkbox" data-feature-field="${esc(feature.field)}"${selected ? ' checked' : ''}${settings.disabled || feature.available === false ? ' disabled' : ''} aria-describedby="${esc(id)}-detail"> ${esc(label)}</label>` +
      `<div id="${esc(id)}-detail" class="micro muted">${esc(feature.description || '')}<br><span class="feature-maturity">${esc(feature.maturity || 'Experimental preview')}</span> · ` +
      `${requirements.length ? 'Requires: ' + esc(requirements.join(', ')) + '.' : 'No optional prerequisites.'}${unavailable ? ' ' + esc(unavailable) : ''}</div></div>`;
  };
  const marker = descriptors.find(feature => feature.field === 'featureRulesVersion');
  const pilot = marker ? row(marker) : `<div class="feature-option"><label for="${esc(featureSelectionId('featureRulesVersion', prefix))}"><input id="${esc(featureSelectionId('featureRulesVersion', prefix))}" type="checkbox" disabled> Modular combinations preview</label><div class="micro muted">Unavailable in this engine. Existing cumulative setup remains unchanged.</div></div>`;
  // The pressed card already says which edition this is; the summary stays visible only when it adds something.
  const plainEdition = rules.valid && (!!options.financialGroupVersion || !selectedFeatureCount(rules) && options.bankEconomicsVersion === 2);
  return `<div class="feature-selection-summary small${plainEdition ? ' sr-only' : ''}" role="status" aria-live="polite">${esc(featureSelectionSummary(options))}</div>` +
    `<div class="feature-modes" role="group" aria-label="Campaign edition">` + editionChoice('core', !selectedFeatureCount(rules), prefix, settings.disabled) + editionChoice('expanded', !!options.financialGroupVersion, prefix, settings.disabled) + '</div>' +
    `<details class="feature-edition-more"><summary>Everything Expanded adds</summary><ul class="small">${expandedEditionDescription().map(text => '<li>' + esc(text) + '</li>').join('')}</ul>` +
    '<p class="small">Systems work together; starting a subsidiary remains your choice. Rules are fixed once play starts. Preview balance remains provisional.</p></details>' +
    `<details hidden class="feature-selection-details" data-feature-prefix="${esc(prefix)}"${(settings.expanded ?? featureSelectionExpansion[prefix]) ? ' open' : ''}><summary>Compatibility settings</summary>` +
    `<div hidden data-feature-fields>` +
    pilot + descriptors.filter(feature => feature.field !== 'featureRulesVersion').map(row).join('') + '</div></details>' +
    '<div class="feature-selection-status small bad" role="alert"></div>';
}
// Each edition card names itself and says what it is; the pressed card is the edition that will be played.
function editionChoice(edition, pressed, prefix, disabled) {
  const id = (prefix || 'setup-') + edition + 'EditionInfo', name = edition === 'core' ? 'Core edition' : 'Expanded edition';
  return `<button type="button" class="btn feature-mode-card" data-feature-mode="${edition}" aria-pressed="${pressed}" aria-label="${name}" aria-describedby="${esc(id)}"${disabled ? ' disabled' : ''}>` +
    `<b>${name}</b><span id="${esc(id)}" class="feature-mode-info">${esc(edition === 'core' ? coreEditionDescription().join('. ') : 'The full simulation: 6 markets, staff, advertising, business banking, optional subsidiaries')}.</span></button>`;
}
function selectedFeatureCount(rules) { return rules.features.filter(feature => feature.visible && feature.enabled).length; }
function coreEditionDescription() {
  return ['The classic game: banking rivalry with deposits and loans', 'You pick the map: 4 to 12 markets'];
}
function expandedEditionDescription() {
  return ['Six regional markets with a finite customer economy and sustained rivalry: market dominance does not automatically end play', 'Persistent loan and deposit products, qualified company lending, a shared Fed calendar and fixed or liquid bank investments', 'Offices, shared service rooms, departments and specialist teams', 'Advertising, customer onboarding, business accounts and service contracts', 'Research delivery, optional insurance, investment advice, brokerage and custody businesses, company shares and reviewed acquisitions'];
}
function featureSelectionError(container, binding, message) {
  const status = container.querySelector?.('.feature-selection-status');
  if (status) status.textContent = message;
  if (binding.onError) binding.onError(message);
}
function closeFeatureSelectionConfirmation() {
  const pending = pendingFeatureSelection;
  if (!pending) return;
  pendingFeatureSelection = null;
  const dialog = $('#featureSelectionDialog');
  if (dialog.close && dialog.open) dialog.close();
  dialog.classList.add('hidden');
  const binding = pending.container._featureSelectionBinding;
  if (binding?.onPendingChange) binding.onPendingChange(false);
  const focus = pending.control?.id ? $('#' + pending.control.id) : pending.control;
  focus?.focus?.();
}
function cancelFeatureSelectionConfirmation() { closeFeatureSelectionConfirmation(); return false; }
function commitFeatureSelection(pending) {
  const binding = pending.container._featureSelectionBinding;
  if (!binding || binding.canEdit?.() === false || (binding.getRevision?.() ?? 0) !== pending.revision || JSON.stringify(binding.read()) !== pending.before) {
    featureSelectionError(pending.container, binding || {}, 'Settings changed while confirmation was open. Review the current selection and try again.');
    return false;
  }
  try {
    if (binding.commit(pending.proposal.options, pending.revision) === false) return false;
    // Commit may replace the controls. Restore focus to the new node, not the
    // detached checkbox that closed the confirmation dialog.
    if (pending.control?.id) $('#' + pending.control.id)?.focus?.();
    else if(pending.control?.dataset?.featureMode)pending.container.querySelector?.('[data-feature-mode="'+pending.control.dataset.featureMode+'"]')?.focus?.();
    return true;
  } catch (error) { featureSelectionError(pending.container, binding, error.message); return false; }
}
function confirmFeatureSelection() {
  const pending = pendingFeatureSelection;
  if (!pending) return false;
  closeFeatureSelectionConfirmation();
  return commitFeatureSelection(pending);
}
function bindFeatureSelection(container, binding) {
  const element = typeof container === 'string' ? $(container) : container;
  element._featureSelectionBinding = binding;
  if (element._featureSelectionBound) return;
  element._featureSelectionBound = true;
  element.addEventListener('toggle', event => {
    const prefix = event.target?.dataset?.featurePrefix;
    if (typeof prefix === 'string') featureSelectionExpansion[prefix] = !!event.target.open;
  }, true);
  element.addEventListener('click', event => {
    // The edition card holds a title and a description; a click on either selects the card.
    const button = event.target?.closest?.('[data-feature-mode]') || event.target, mode = button?.dataset?.featureMode;
    if (!mode) return;
    const field = mode === 'core' ? 'campaignRulesVersion' : 'facilityExtensionsVersion';
    const input = element.querySelector(`[data-feature-field="${field}"]`);
    if (!input || input.disabled) return;
    input._editionRequest = mode;
    input._editionButton = button;
    input.checked = mode !== 'core';
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  element.addEventListener('change', event => {
    const control = event.target, field = control?.dataset?.featureField;
    if (!field) return;
    const current = element._featureSelectionBinding, options = current.read(), requested = !!control.checked;
    const edition = control._editionRequest, editionButton = control._editionButton;
    delete control._editionRequest; delete control._editionButton;
    const details = control.closest?.('details');
    if (details?.dataset?.featurePrefix !== undefined) featureSelectionExpansion[details.dataset.featurePrefix] = !!details.open;
    control.checked = Number(options[field] || 0) > 0;
    if (control.disabled || current.canEdit?.() === false) return;
    if (featureSelectionPending()) cancelFeatureSelectionConfirmation();
    try {
      const descriptor = featureSelectionDescriptors().find(feature => feature.field === field);
      if (!descriptor || descriptor.available === false) throw Error('This optional system is unavailable in this engine.');
      const proposal = edition ? E.previewCampaignEdition(options, edition, { currentReporting: true, currentEconomics: true, currentRivalry: true, currentResearch: true, currentLending: true, currentMonetaryPolicy: true, currentBusiness: true, currentDigitalCommercial: true, currentPartnerCards: true, currentCardEconomics: true, currentBankCards: true, currentResearchTree: true }) : E.previewFeatureSelection(options, { field, value: requested ? descriptor.setupVersion : 0 });
      if (!proposal.rules.valid) throw Error(proposal.rules.issues.map(issue => issue.message).join(' '));
      const pending = { container: element, control: editionButton || control, proposal, revision: current.getRevision?.() ?? 0, before: JSON.stringify(options) };
      if ((edition && element.id === 'setupFeatureOptions') || !proposal.requiresConfirmation) { commitFeatureSelection(pending); return; }
      pendingFeatureSelection = pending;
      $('#featureSelectionTitle').textContent = edition ? (edition === 'expanded' ? 'Choose Expanded edition?' : 'Choose Core edition?') : (requested ? 'Enable ' : 'Disable ') + descriptor.label + '?';
      $('#featureSelectionExplanation').textContent = edition ? 'This changes the setup for the next campaign only. Existing saves are unchanged. Nothing changes until you confirm.' : 'This selection also changes the systems below. Nothing changes until you confirm.';
      $('#featureSelectionAffected').innerHTML = edition ? (edition === 'expanded' ? expandedEditionDescription() : [...coreEditionDescription(), 'Expanded systems will be off for this new campaign']).map(text => '<li>' + esc(text) + '</li>').join('') : proposal.changes.filter(change => change.field !== field).map(change =>
        `<li>${esc(change.label)}: ${change.to ? 'on' : 'off'}${change.reason ? ' — ' + esc(change.reason) : ''}</li>`).join('');
      const dialog = $('#featureSelectionDialog'); dialog.classList.remove('hidden');
      if (dialog.showModal && !dialog.open) dialog.showModal();
      $('#featureSelectionCancel').focus?.();
      if (current.onPendingChange) current.onPendingChange(true);
    } catch (error) { featureSelectionError(element, current, error.message); }
  });
}
// Expanded always plays six markets in two regions, whatever map size is chosen. Show that size and lock
// the selects while it applies; going back to Core restores the player's own choice. The engine forces the
// same scope, so the value passed to campaign creation does not change the game.
const SETUP_SCOPE_IDS = Object.freeze(['aiScope', 'hotScope', 'lanScope', 'hostScope', 'ghScope', 'onlineScope']);
function syncScopeSelectors(options) {
  const fixed = E.campaignRules(options, { context: 'lobby' }).enabled.includes('campaignRulesVersion');
  if($('#exRulesLabel'))$('#exRulesLabel').hidden=options.researchTreeVersion!==1;
  for (const id of SETUP_SCOPE_IDS) {
    const select = $('#' + id), note = $('#' + id + 'Note');
    if (!select) continue;
    if (fixed && !select.disabled) { select.dataset.chosenScope = select.value; select.value = 'regional'; }
    else if (!fixed && select.disabled && select.dataset.chosenScope) { select.value = select.dataset.chosenScope; delete select.dataset.chosenScope; }
    select.disabled = fixed;
    if (note) note.hidden = !fixed;
  }
}
function initializeSetupFeatures() {
  const container = $('#setupFeatureOptions'), initial = readSetupFeatureOptions();
  // This is a new-game draft, not an import or a running campaign. Standard
  // Core gets the same reporting profile as an explicit Core edition choice.
  const options = E.campaignRules(initial, { context: 'lobby' }).enabled.length === 0
    ? E.previewCampaignEdition(initial, 'core', { currentReporting: true, currentEconomics: true, currentRivalry: true, currentResearch: true, currentLending: true, currentMonetaryPolicy: true, currentBusiness: true, currentDigitalCommercial: true, currentPartnerCards: true, currentCardEconomics: true, currentBankCards: true, currentResearchTree: true }).options : initial;
  const refresh = selected => { container.innerHTML = renderFeatureSelection(selected); syncScopeSelectors(selected); };
  refresh(options);
  // Read the committed selection, not the browser's already-toggled checkbox.
  let committed = options;
  bindFeatureSelection(container, { read: () => ({ ...committed }), getRevision: () => setupFeatureRevision,
    commit: selected => { committed = { ...selected }; setupFeatureRevision++; refresh(committed); }, onError: setStartMessage });
  $('#featureSelectionConfirm').addEventListener('click', confirmFeatureSelection);
  $('#featureSelectionCancel').addEventListener('click', cancelFeatureSelectionConfirmation);
  $('#featureSelectionDialog').addEventListener('cancel', event => { event.preventDefault(); cancelFeatureSelectionConfirmation(); });
}
initializeSetupFeatures();
