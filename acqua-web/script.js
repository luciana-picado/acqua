/*
  Configuración central del presupuesto.
  Acá podés editar precios unitarios, mano de obra, ganancia y reglas
  sin tocar la lógica de cálculo.
*/
const CONFIG = {
  baseArea: 18,
  minChargedArea: 18,
  roundingStep: 100000,
  fixedProfit: 2000000,
  workDays: 14,
  filtration: {
    areaPerSystem: 36,
    systemCost: 650000,
  },
  laborDailyRate: {
    maestroMayor: 90000,
    jefeObra: 75000,
    ayudante1: 50000,
    ayudante2: 50000,
  },
  extrasUnitCosts: {
    playaHumedaExternaM2: 160000,
    cascadaM2: 220000,
    solariumM2: 130000,
    guardaPerimetralByWidth: {
      17: 12000,
      18: 13000,
      19: 14000,
      20: 15000,
      21: 16000,
      22: 17000,
      23: 18000,
      24: 19000,
    },
  },
  // Materiales base de referencia para piscina 6x3 (18 m²)
  baseMaterials: {
    ladrillosGabinete: { qty: 24, unitCost: 2500 },
    tapaGabinete: { qty: 1, unitCost: 18000 },
    hormigonH30M3: { qty: 7.5, unitCost: 115000 },
    bolsasCemento: { qty: 18, unitCost: 11500 },
    hidroFugoCeresita20kg: { qty: 1, unitCost: 44000 },
    bolsasCal25kg: { qty: 12, unitCost: 6500 },
    arenaM3: { qty: 3, unitCost: 38000 },
    hierrosDel6: { qty: 65, unitCost: 8000 },
    baldosones: { qty: 34, unitCost: 9000 },
    alambreKg: { qty: 3, unitCost: 3000 },
    pastinaKg: { qty: 20, unitCost: 2500 },
  },
  // Revestimiento obligatorio: se elige uno
  coatingOptions: {
    venecitas: { qty: 57, unitCost: 24000, label: 'Venecitas' },
    pintura: { qty: 20, unitCost: 18000, label: 'Pintura' },
  },
};

// Estado simple de UI para guardar forma seleccionada
const state = { shape: 'Rectangular' };

// Atajo para obtener elementos por ID
function $(id) {
  return document.getElementById(id);
}

// Selectores usados en eventos y cálculo
const selectors = {
  largo: $('largo'),
  ancho: $('ancho'),
  result: $('result'),
  calculateBtn: $('calculateBtn'),
  acceptLegal: $('acceptLegal'),
  revestimiento: () => document.querySelector('input[name="revestimiento"]:checked').value,
};

// Activa visualmente la forma elegida y la guarda en estado
function setupShapeSelector() {
  document.querySelectorAll('.shape-option').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.shape-option').forEach((b) => b.classList.remove('active'));
      button.classList.add('active');
      state.shape = button.dataset.shape;
    });
  });
}

// Sincroniza sliders con su etiqueta visible
function setupRanges() {
  [['playaM2', 'playaM2Value'], ['cascadaM2', 'cascadaM2Value'], ['solariumM2', 'solariumM2Value'], ['guardaMl', 'guardaMlValue'], ['largo', 'largoValue'], ['ancho', 'anchoValue']]
    .forEach(([rangeId, outputId]) => {
      const range = $(rangeId);
      const output = $(outputId);
      if (!range || !output) return;
      range.addEventListener('input', () => { output.textContent = range.value; });
    });
}

// Muestra/oculta controles de extras y carga anchos de guarda
function setupExtras() {
  [['extraPlaya', 'extraPlayaOptions'], ['extraCascada', 'extraCascadaOptions'], ['extraSolarium', 'extraSolariumOptions'], ['extraGuarda', 'extraGuardaOptions']]
    .forEach(([checkId, optionsId]) => {
      const checkbox = $(checkId);
      const options = $(optionsId);
      checkbox.addEventListener('change', () => { options.hidden = !checkbox.checked; });
    });

  const guardaSelect = $('guardaAncho');
  Object.keys(CONFIG.extrasUnitCosts.guardaPerimetralByWidth).forEach((ancho) => {
    const option = document.createElement('option');
    option.value = ancho;
    option.textContent = `${ancho} cm`;
    guardaSelect.appendChild(option);
  });
  guardaSelect.value = '20';
}

// Área por largo x ancho (rectángulo contenedor)
function computeArea(largo, ancho) { return largo * ancho; }

// Aplica regla de cobro mínimo para áreas chicas
function getChargedArea(area) { return Math.max(area, CONFIG.minChargedArea); }

// Calcula costo de materiales escalando por factor área/18
function materialCostFromPoolFactor(factor, revestimientoKey) {
  const baseMaterialsCost = Object.values(CONFIG.baseMaterials).reduce((sum, material) => sum + material.qty * material.unitCost, 0);
  const coating = CONFIG.coatingOptions[revestimientoKey];
  return (baseMaterialsCost + coating.qty * coating.unitCost) * factor;
}

// Mano de obra total = suma diaria x días de obra
function laborCost() {
  const dailyTotal = Object.values(CONFIG.laborDailyRate).reduce((sum, cost) => sum + cost, 0);
  return dailyTotal * CONFIG.workDays;
}

// Filtrado: 1 sistema cada 36 m² (o fracción)
function filtrationCost(chargedArea) {
  const filtrationSystems = Math.ceil(chargedArea / CONFIG.filtration.areaPerSystem);
  return { filtrationSystems, total: filtrationSystems * CONFIG.filtration.systemCost };
}

// Suma extras seleccionados y arma detalle para mostrar en el resultado
function extrasCost() {
  let total = 0;
  const details = [];

  if ($('extraPlaya').checked) {
    const m2 = Number($('playaM2').value);
    const amount = m2 * CONFIG.extrasUnitCosts.playaHumedaExternaM2;
    total += amount;
    details.push(`Playa húmeda externa (${m2} m²): ${formatCurrency(amount)}`);
  }

  if ($('extraCascada').checked) {
    const m2 = Number($('cascadaM2').value);
    const amount = m2 * CONFIG.extrasUnitCosts.cascadaM2;
    total += amount;
    details.push(`Cascada (${m2} m²): ${formatCurrency(amount)}`);
  }

  if ($('extraSolarium').checked) {
    const m2 = Number($('solariumM2').value);
    const amount = m2 * CONFIG.extrasUnitCosts.solariumM2;
    total += amount;
    details.push(`Solarium (${m2} m²): ${formatCurrency(amount)}`);
  }

  if ($('extraGuarda').checked) {
    const width = Number($('guardaAncho').value);
    const ml = Number($('guardaMl').value);
    const amount = ml * CONFIG.extrasUnitCosts.guardaPerimetralByWidth[width];
    total += amount;
    details.push(`Guarda perimetral (${ml} ml, ${width} cm): ${formatCurrency(amount)}`);
  }

  return { total, details };
}

// Redondea al múltiplo configurado (100.000 por defecto)
function roundPrice(value) { return Math.round(value / CONFIG.roundingStep) * CONFIG.roundingStep; }

// Da formato de moneda ARS
function formatCurrency(amount) {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(amount);
}

// Imprime datos en el bloque de resultados
function renderResult(data) {
  $('resForma').textContent = state.shape;
  $('resLargo').textContent = data.largo;
  $('resAncho').textContent = data.ancho;
  $('resArea').textContent = data.area.toFixed(2);
  $('resFiltros').textContent = data.filtrationSystems;

  const detailList = $('resDetalle');
  detailList.innerHTML = '';
  data.summaryLines.forEach((line) => {
    const li = document.createElement('li');
    li.textContent = line;
    detailList.appendChild(li);
  });

  $('resPrecio').textContent = formatCurrency(data.finalPrice);
  selectors.result.hidden = false;
}

// Función principal: valida legal, calcula costos y muestra salida
function calculate() {
  if (!selectors.acceptLegal.checked) {
    alert('Debés aceptar la advertencia legal para ver el presupuesto estimado.');
    return;
  }

  const largo = Number(selectors.largo.value);
  const ancho = Number(selectors.ancho.value);
  const area = computeArea(largo, ancho);
  const chargedArea = getChargedArea(area);
  const factor = chargedArea / CONFIG.baseArea;

  const revestimientoKey = selectors.revestimiento();
  const revestimientoLabel = CONFIG.coatingOptions[revestimientoKey].label;

  const materials = materialCostFromPoolFactor(factor, revestimientoKey);
  const labor = laborCost();
  const filtration = filtrationCost(chargedArea);
  const extras = extrasCost();

  const rawPrice = materials + labor + filtration.total + extras.total + CONFIG.fixedProfit;
  const finalPrice = roundPrice(rawPrice);

  const summaryLines = [
    `Revestimiento: ${revestimientoLabel}`,
    `Área de cobro aplicada: ${chargedArea.toFixed(2)} m² (mínimo 18 m²).`,
    `Sistemas de filtrado: ${filtration.filtrationSystems} (1 cada 36 m²).`,
    ...extras.details,
  ];

  if (!extras.details.length) {
    summaryLines.push('Sin extras opcionales agregados.');
  }

  renderResult({ largo, ancho, area, filtrationSystems: filtration.filtrationSystems, finalPrice, summaryLines });
}

// Inicialización de la interfaz
setupShapeSelector();
setupRanges();
setupExtras();
selectors.calculateBtn.addEventListener('click', calculate);
