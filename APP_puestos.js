/**
 * Visualizador de Puestos y Corrales Ganaderos - Puna Argentina
 * Autor: Casagranda-Navarro et al. 2026
 * Versión: Multilingüe (Español/English)
 */

// --- 1. DATOS Y RECURSOS ---
var subcuencas = ee.FeatureCollection("users/CarlosNavarro/Subccas_32"),
    puestos = ee.FeatureCollection("users/cnavarro/Puestos/Maps_of_corrals_and_cattleRanches_in_the_ArgentinePuna_v2_EPSG32719"),
    Puna = ee.FeatureCollection("users/cnavarro/Puestos/StudyArea_edited");

var NDVI = ee.Image("users/cnavarro/Puestos/NDVI_SR_SENTINEL_Median_2018-2022_Season1-12_InterAnnualMedian_EPSG32619_Pixel30");
var DEM = ee.Image("users/cnavarro/Puestos/Topographic/DEM_SRTM").updateMask(ee.Image("users/cnavarro/Puestos/Topographic/DEM_SRTM").gt(0));
var LST = ee.Image("users/cnavarro/Puestos/LST_SR_SENTINEL_Median_2018-2022_Season1-12_InterAnnualMedian_EPSG32620_Pixel30").subtract(273.15); 
var Slope = ee.Image("users/cnavarro/Puestos/Topographic/Slope_SRTM_30m");

// Filtro puestos y corrales 
var ids = ee.List([1, 2, 3, 4]); 
puestos = puestos.filter(ee.Filter.inList('category', ids));

// --- 2. DICCIONARIO DE TRADUCCIÓN ---
var dict = {
  'ES': {
    title: 'Visor de puestos y corrales de la Puna Argentina',
    desc: 'Se presenta un mapa de distribución de corrales y puestos ganaderos en la Puna Argentina. Los puntos representan la localización identificada manualmente en Google Earth. Se distingue entre activos e inactivos según rastros recientes de ocupación.',
    filterLabel: 'Filtro Espacial:',
    envLabel: 'Capas Ambientales:',
    placeholder: 'Conteos por subcuenca...',
    chartTitle: 'Puestos y corrales ganaderos en ',
    inspectorTitle: 'Inspector de Capas',
    inspectorClick: 'Clic en mapa para valores',
    legendTitle: 'Leyenda',
    catNames: ['Corrales Act', 'Corrales Inact', 'Puestos Act', 'Puestos Inact'],
    layerNames: ['NDVI', 'Elevación (DEM)', 'Pendiente', 'Temperatura (°C)'],
    langBtn: 'English'
  },
  'EN': {
    title: 'Argentine Puna Puestos and Corrals Viewer',
    desc: 'Map of livestock corrals and puestos in the Argentine Puna. Points represent locations manually identified in Google Earth. Distinction is made between active and inactive based on recent animal occupation signs.',
    filterLabel: 'Spatial Filter:',
    envLabel: 'Environmental Layers:',
    placeholder: 'Counts by sub-basin...',
    chartTitle: 'Livestock puestos and corrals in ',
    inspectorTitle: 'Layer Inspector',
    inspectorClick: 'Click on map for values',
    legendTitle: 'Legend',
    catNames: ['Active Corrals', 'Inactive Corrals', 'Active Puestos', 'Inactive Puestos'],
    layerNames: ['NDVI', 'Elevation (DEM)', 'Slope', 'Temperature (°C)'],
    langBtn: 'Español'
  }
};

var currentLang = 'ES';
var state = { capa: NDVI, nombre: 'NDVI' };
var cbUpdates = []; // Variable global para rastrear actualizaciones de checkboxes

// --- 3. CONFIGURACIÓN DEL MAPA ---
Map.setOptions('SATELLITE');
Map.centerObject(Puna, 7);

var layerPuestos = ui.Map.Layer(puestos.map(function(f) {
  var col = ee.Dictionary({'1':'darkgreen','2':'brown','3':'darkblue','4':'black'}).get(f.get('category'), 'gray');
  return f.set({style: {color: col, width: 2, fillColor: '00000000'}});
}).style({styleProperty: 'style'}), {}, "Puestos y corrales");

Map.layers().add(layerPuestos);

var refreshZOrder = function() {
  var layers = Map.layers();
  layers.remove(layerPuestos);
  layers.add(layerPuestos);
};

// --- 4. INTERFAZ DE USUARIO ---
var mainPanel = ui.Panel({style: {width: '420px', padding: '15px'}});
ui.root.insert(0, mainPanel);

// Elementos UI que necesitan actualización dinámica
var lblTitle = ui.Label('', {fontSize: '22px', fontWeight: 'bold', color: '2c3e50'});
var lblDesc = ui.Label('', {fontSize: '14px', color: '34495e'});
var lblFilter = ui.Label('', {fontWeight: 'bold'});
var lblEnv = ui.Label('', {fontWeight: 'bold'});
var resultsPanel = ui.Panel({style: {margin: '10px 0', border: '1px solid #ecf0f1', padding: '10px'}});
var legend = ui.Panel({style: {position: 'bottom-left', padding: '10px'}});
var inspector = ui.Panel({style: {position: 'bottom-right', width: '200px', padding: '10px', border: '1px solid #bdc3c7'}});

// Botón de Cambio de Idioma (Flotante en el mapa)
var btnLang = ui.Button({
  label: 'English',
  onClick: function() {
    currentLang = currentLang === 'ES' ? 'EN' : 'ES';
    updateUI();
  },
  style: {position: 'top-right'}
});
Map.add(btnLang);

// Función Maestra de Actualización de Interfaz
function updateUI() {
  var lang = dict[currentLang];
  
  lblTitle.setValue(lang.title);
  lblDesc.setValue(lang.desc);
  lblFilter.setValue(lang.filterLabel);
  lblEnv.setValue(lang.envLabel);
  btnLang.setLabel(lang.langBtn);
  subSelector.setPlaceholder(lang.placeholder);
  
  // Actualizar Checkboxes de capas
  cbUpdates.forEach(function(fn) { fn(); });
  
  // Actualizar Leyenda
  legend.clear();
  legend.add(ui.Label(lang.legendTitle, {fontWeight: 'bold', fontSize: '14px'}));
  var colors = ['darkgreen', 'brown', 'darkblue', 'black'];
  lang.catNames.forEach(function(name, i){
    legend.add(ui.Panel([
      ui.Label({style:{backgroundColor:colors[i], padding:'8px', margin:'0 8px 4px 0', border:'1px solid #000'}}),
      ui.Label(name, {fontSize:'12px'})
    ], ui.Panel.Layout.Flow('horizontal')));
  });
  
  // Actualizar Inspector
  inspector.clear();
  inspector.add(ui.Label(lang.inspectorTitle, {fontWeight: 'bold'}));
  inspector.add(ui.Label(lang.inspectorClick, {fontSize: '11px', color: '7f8c8d'}));
}

// Construcción del Panel Principal
mainPanel.add(lblTitle).add(lblDesc);
mainPanel.add(ui.Label('___________________________________________________________', {fontWeight: 'bold',color: '7393B3'}));
mainPanel.add(resultsPanel);

var subSelector = ui.Select({
  items: subcuencas.aggregate_array('Subcca').getInfo(),
  onChange: function(name) {
    resultsPanel.clear();
    var sub = subcuencas.filter(ee.Filter.eq('Subcca', name));
    Map.centerObject(sub, 10);
    Map.layers().set(1, ui.Map.Layer(sub.style({fillColor: '00000000', color:'e74c3c', width: 2}), {}, "Límite: " + name));
    refreshZOrder();

    var counts = [1,2,3,4].map(function(id) {
      return puestos.filter(ee.Filter.eq('category', id)).filterBounds(sub.geometry()).size();
    });

    ee.List(counts).evaluate(function(vals) {
      var categories = dict[currentLang].catNames;
      var dataTable = ee.FeatureCollection(vals.map(function(v, i) {
        return ee.Feature(null, {'cat': categories[i], 'val': v});
      }));
      resultsPanel.add(ui.Chart.feature.byFeature(dataTable, 'cat', 'val')
        .setChartType('ColumnChart').setOptions({
          title: dict[currentLang].chartTitle + name, 
          legend: {position: 'none'}, 
          colors: ['#34495e']
        }));
    });
  }
});

mainPanel.add(lblFilter).add(subSelector);

// Panel de Capas Ambientales
var envPanel = ui.Panel({style: {margin: '15px 0', padding: '10px', backgroundColor: '#fdfefe', border: '1px solid #ecf0f1'}});
envPanel.add(lblEnv);

var listaCapas = [
  {id: 'NDVI', img: NDVI, vis: {min: 0, max: 0.5, palette: ['white', 'green']}},
  {id: 'DEM', img: DEM, vis: {min: 3000, max: 6000, palette: ['#1a9850', '#fee08b', '#d73027']}},
  {id: 'Slope', img: Slope, vis: {min: 0, max: 40, palette: ['white', 'orange', 'red']}},
  {id: 'LST', img: LST, vis: {min: 0, max: 35, palette: ['blue', 'yellow', 'red']}}
];

listaCapas.forEach(function(obj, index) {
  var cb = ui.Checkbox('', false);
  
  var updateThisCheckbox = function() {
    cb.setLabel(dict[currentLang].layerNames[index]);
  };
  
  cbUpdates.push(updateThisCheckbox);
  envPanel.add(cb);

  cb.onChange(function(checked) {
    var nombreCapa = dict[currentLang].layerNames[index];
    if(checked) {
      Map.layers().insert(0, ui.Map.Layer(obj.img, obj.vis, nombreCapa));
      state.capa = obj.img; state.nombre = nombreCapa;
      refreshZOrder();
    } else {
      Map.layers().forEach(function(l){ 
        if(l && (l.getName() === dict['ES'].layerNames[index] || l.getName() === dict['EN'].layerNames[index])) {
          Map.remove(l);
        }
      });
    }
  });
});

mainPanel.add(envPanel);

// Créditos Finales
mainPanel.add(ui.Label('Autor: Casagranda-Navarro et al. 2026', {fontSize: '12px', color: '7f8c8d'}));
mainPanel.add(ui.Label('Paper Original / Original Paper', {color: '2980b9', fontSize: '13px'}, 'https://dx.doi.org/10.2139/ssrn.6149297'));
mainPanel.add(ui.Label('CONICET Dataset (Shapefile) 🦙', {color: '2980b9', fontSize: '13px', fontWeight: 'bold'}, 'https://datosdeinvestigacion.conicet.gov.ar/handle/11336/281088'));
mainPanel.add(ui.Label('Zenodo Dataset v2.0 (Shapefile)', {color: '2980b9', fontSize: '13px', fontWeight: 'bold'}, 'https://doi.org/10.5281/zenodo.25769375'));

// Inicializar componentes en el mapa
Map.add(legend);
Map.add(inspector);
updateUI(); // Carga inicial

// --- 5. EVENTO CLICK DEL MAPA ---
Map.onClick(function(coords) {
  inspector.clear(); inspector.add(ui.Label('...', {color: 'gray'}));
  state.capa.reduceRegion({reducer: ee.Reducer.first(), geometry: ee.Geometry.Point(coords.lon, coords.lat), scale: 30}).evaluate(function(res) {
    inspector.clear();
    if (res) {
      var val = res[Object.keys(res)[0]];
      // Identificar unidad dinámicamente según el nombre de la capa
      var currentName = state.nombre;
      var unit = '';
      if (currentName.indexOf('Temp') !== -1) unit = ' °C';
      if (currentName.indexOf('Elev') !== -1 || currentName.indexOf('DEM') !== -1) unit = ' m';
      
      inspector.add(ui.Label(currentName, {fontWeight: 'bold', fontSize: '12px'}));
      inspector.add(ui.Label((val ? val.toFixed(2) : 'N/D') + unit, {fontSize: '18px', color: '#27ae60', fontWeight: 'bold'}));
    }
  });
});
