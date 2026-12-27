/* Civil A3D — tamaños predefinidos para cocina y mesones.
   Estos artefactos no se dimensionan a mano: se eligen entre pequeño, mediano y grande.
   Las medidas son ancho × largo en metros; el alto sale del catálogo. */
(function (HP) {
  'use strict';
  HP.TAM = {
    estufa: [['Pequeña', 0.50, 0.55], ['Mediana', 0.60, 0.60], ['Grande (4 hornillas)', 0.76, 0.60]],
    nevera: [['Pequeña', 0.60, 0.65], ['Mediana', 0.70, 0.70], ['Grande (doble puerta)', 0.90, 0.75]],
    lavaplatos: [['Pequeño', 0.80, 0.55], ['Mediano', 1.20, 0.55], ['Grande (doble)', 1.60, 0.55]],
    meson_recto: [['Pequeño', 1.60, 0.62], ['Mediano', 2.00, 0.62], ['Grande', 2.60, 0.62]],
    meson_cuadro: [['Pequeño', 1.00, 1.00], ['Mediano', 1.20, 1.20], ['Grande', 1.60, 1.60]],
    meson_l: [['Pequeño', 1.80, 1.80], ['Mediano', 2.40, 2.40], ['Grande', 3.00, 3.00]]
  };
  // Opción seleccionada: la que coincide con las medidas guardadas; si no hay, la mediana.
  HP.tamSelected = function (type, aw, al) {
    const L = HP.TAM[type] || [];
    const i = L.findIndex(([, w, l]) => Math.abs((aw ?? -1) - w) < 0.005 && Math.abs((al ?? -1) - l) < 0.005);
    return i < 0 ? 1 : i;
  };
})(window.HP);
