import type { SonarContact, SonarContactId } from './types';

export const SPECIMEN_COUNT = 8;
export const ARTIFACT_COUNT = 4;
export const TOTAL_CONTACT_COUNT = 12;

export const SONAR_CONTACTS: readonly SonarContact[] = [
  {
    kind: 'specimen',
    id: 'moon-jellyfish',
    name: 'Moon Jellyfish',
    scientificName: 'Aurelia aurita',
    zoneId: 'sunlight',
    depthMeters: 85,
    habitatMinDepthMeters: 0,
    habitatMaxDepthMeters: 200,
    coordinates: "11°22.1'N 142°35.2'E",
    horizontalPercent: 32,
    accentHex: '#64DFDF',
    pressureTolerance: '1 – 21 ATM',
    bioluminescenceWavelengthNm: null,
    opticalSignature: 'Translucent Solar Caustic Refraction',
    sizeSpec: '25 – 40 cm bell diameter',
    bioluminescentCueIntensity: 0.55,
    maxDriftPx: 22,
    fieldNote:
      'Suspended inside the upper epipelagic thermocline, this nearly transparent scyphozoan pulses with rhythmic bell contractions that bend downward solar caustics through its gelatinous mesoglea. Lacking true bioluminescence, it relies on optical invisibility across sunlit open water while sweeping plankton toward four clover-shaped oral arms.',
    callouts: [
      {
        id: 'moon-gonads',
        label: 'Four Horseshoe Gonads',
        detail:
          'Pale, semi-opaque reproductive rings visible through the saucer bell; they shift from pearlescent ivory to soft lavender depending on planktonic diet.',
        xPercent: 50,
        yPercent: 34,
      },
      {
        id: 'moon-rhopalia',
        label: 'Rhopalia Sensory Clubs',
        detail:
          'Eight evenly spaced marginal balance organs containing gravity-sensing statocysts and simple light-detecting ocelli that orient the bell toward surface light.',
        xPercent: 76,
        yPercent: 46,
      },
      {
        id: 'moon-oral-arms',
        label: 'Frilled Oral Arms',
        detail:
          'Four trailing, mucus-lined feeding curtains that convey immobilized copepods and micro-larvae upward into the central gastric pouches.',
        xPercent: 48,
        yPercent: 68,
      },
      {
        id: 'moon-tentacles',
        label: 'Marginal Ciliated Tentacles',
        detail:
          'Hundreds of fine peripheral filaments armed with mild nematocysts that comb suspended marine snow during slow horizontal drift.',
        xPercent: 26,
        yPercent: 56,
      },
    ],
  },
  {
    kind: 'specimen',
    id: 'comb-jelly',
    name: 'Comb Jelly',
    scientificName: 'Mnemiopsis leidyi',
    zoneId: 'twilight',
    depthMeters: 420,
    habitatMinDepthMeters: 150,
    habitatMaxDepthMeters: 900,
    coordinates: "11°22.3'N 142°35.4'E",
    horizontalPercent: 68,
    accentHex: '#00F5D4',
    pressureTolerance: '16 – 90 ATM',
    bioluminescenceWavelengthNm: 485,
    opticalSignature: '485 nm Cyan-Green + Ciliary Diffraction',
    sizeSpec: '7 – 12 cm lobed body',
    bioluminescentCueIntensity: 0.78,
    maxDriftPx: 24,
    fieldNote:
      'Crossing the dimming mesopelagic veil, this lobate ctenophore propels itself via eight longitudinal combs of fused cilia. By day or submersible Spotlight it diffracts iridescent spectral waves along its flanks; when disturbed in near-darkness, photocytes embedded in its meridional canals erupt in cold 485 nm cyan-green luminescence.',
    callouts: [
      {
        id: 'comb-ctenes',
        label: 'Eight Ctene Comb Rows',
        detail:
          'Synchronized metachronal ciliary plates — the largest organisms on Earth propelled exclusively by cilia — producing shimmering interference fringes.',
        xPercent: 34,
        yPercent: 36,
      },
      {
        id: 'comb-photocytes',
        label: 'Meridional Photocyte Canals',
        detail:
          'Calcium-activated photoproteins lining the gastrovascular canals emit rapid cyan-green bioluminescent cascades when mechanically agitated.',
        xPercent: 64,
        yPercent: 44,
      },
      {
        id: 'comb-lobes',
        label: 'Expanded Oral Lobes',
        detail:
          'Broad, sheer feeding lobes generate stealthy laminar intake currents that draw mesopelagic crustaceans inward without triggering escape reflexes.',
        xPercent: 52,
        yPercent: 74,
      },
      {
        id: 'comb-statocyst',
        label: 'Aboral Statocyst Organ',
        detail:
          'An apical mineral grain balanced on four ciliary springs that coordinates pitch and vertical migration across the Twilight stratum.',
        xPercent: 50,
        yPercent: 18,
      },
    ],
  },
  {
    kind: 'artifact',
    id: 'bathythermograph-probe',
    name: 'Dropped Bathythermograph Probe',
    zoneId: 'twilight',
    depthMeters: 620,
    coordinates: "11°22.4'N 142°35.1'E",
    horizontalPercent: 28,
    accentHex: '#FFE5B4',
    classificationTag: 'OCEANOGRAPHIC INSTRUMENT',
    originYear: '1974 (Expendable XBT-T7)',
    statusSpec: 'Suspended on Fouled Copper Drift Wire',
    pressureEnvironment: '62 ATM',
    dimensionsSpec: '21 cm brass-nose canister · 5.1 cm Ø',
    fieldNote:
      'Deployed from a Pacific research vessel half a century ago to chart the western Mariana thermocline, this expendable bathythermograph snagged mid-descent on a derelict mooring filament. Its hair-thin copper telemetry wire still trails upward toward sunlit epipelagic waters, oxidized emerald against the cold mesopelagic current.',
    callouts: [
      {
        id: 'xbt-thermistor',
        label: 'Weighted Brass Thermistor Nose',
        detail:
          'Ballasted hydrodynamic nose cone housing a precision glass-bead thermistor calibrated to sample seawater temperature every 65 cm of freefall.',
        xPercent: 18,
        yPercent: 50,
      },
      {
        id: 'xbt-spool',
        label: 'Dual-Wound Copper Telemetry Spool',
        detail:
          'Internal bobbin engineered to pay out insulated 0.1 mm twin-lead copper wire simultaneously with a deck-mounted reel so vessel drift could not snap the feed.',
        xPercent: 48,
        yPercent: 50,
      },
      {
        id: 'xbt-fins',
        label: 'Canted Stabilizing Tail Fins',
        detail:
          'Molded hydrofoil fins imparting slow axial spin to maintain a predictable 6.5 m/s descent rate for time-to-depth conversion.',
        xPercent: 76,
        yPercent: 46,
      },
    ],
  },
  {
    kind: 'specimen',
    id: 'vampire-squid',
    name: 'Vampire Squid',
    scientificName: 'Vampyroteuthis infernalis',
    zoneId: 'twilight',
    depthMeters: 780,
    habitatMinDepthMeters: 600,
    habitatMaxDepthMeters: 1200,
    coordinates: "11°22.5'N 142°35.6'E",
    horizontalPercent: 72,
    accentHex: '#00F5D4',
    pressureTolerance: '60 – 120 ATM',
    bioluminescenceWavelengthNm: 465,
    opticalSignature: '465 nm Blue Photophore Cloud',
    sizeSpec: '28 – 30 cm mantle-to-web length',
    bioluminescentCueIntensity: 0.72,
    maxDriftPx: 26,
    fieldNote:
      'Neither true squid nor octopus, this phylogenetic relict thrives inside the oxygen minimum zone where dissolved oxygen drops below five percent saturation. Rather than hunting active prey, it deploys long retractile filaments to harvest drifting marine snow — and when cornered, inverts its velvety webbed mantle and ejects a shimmering cloud of bioluminescent mucus.',
    callouts: [
      {
        id: 'vampire-eyes',
        label: 'Cobalt-Blue Globular Eyes',
        detail:
          'Proportionally the largest eyes in the marine realm relative to body length, tuned to detect single stray photons and faint predator luminescence.',
        xPercent: 48,
        yPercent: 34,
      },
      {
        id: 'vampire-photophores',
        label: 'Arm-Tip Photophores',
        detail:
          'Complex shuttered light organs at each arm tip and behind the ear-like fins capable of flashing disorienting 465 nm blue pulses across blackout water.',
        xPercent: 74,
        yPercent: 64,
      },
      {
        id: 'vampire-filaments',
        label: 'Retractile Velar Filaments',
        detail:
          'Twin slender sensory tendrils extending up to eight times body length to sweep organic detritus and fecal pellets from the surrounding water column.',
        xPercent: 28,
        yPercent: 52,
      },
      {
        id: 'vampire-cirri',
        label: 'Webbed Mantle & Fleshy Cirri',
        detail:
          'Dark crimson webbing lined with soft, non-stinging cirri that invert over the mantle in a defensive pineapple posture while preserving neutral buoyancy.',
        xPercent: 52,
        yPercent: 72,
      },
    ],
  },
  {
    kind: 'specimen',
    id: 'humpback-anglerfish',
    name: 'Humpback Anglerfish',
    scientificName: 'Melanocetus johnsonii',
    zoneId: 'midnight',
    depthMeters: 1650,
    habitatMinDepthMeters: 1000,
    habitatMaxDepthMeters: 3000,
    coordinates: "11°22.7'N 142°35.3'E",
    horizontalPercent: 30,
    accentHex: '#00F5D4',
    pressureTolerance: '100 – 300 ATM',
    bioluminescenceWavelengthNm: 475,
    opticalSignature: '475 nm Symbiotic Esca Lure',
    sizeSpec: '12 – 18 cm (female)',
    bioluminescentCueIntensity: 0.85,
    maxDriftPx: 24,
    fieldNote:
      'In the perpetual blackness below 1,000 meters, metabolic economy rules every adaptation. This solitary bathypelagic female hangs motionless like a soot-black sphere, conserving calories while culturing glowing symbiotic bacteria inside her cantilevered dorsal esca. Its steady 475 nm cyan-blue beacon draws curious prey within millimeters of her upward-hinged jaws.',
    callouts: [
      {
        id: 'angler-esca',
        label: 'Bioluminescent Esca Lure',
        detail:
          'Fleshy lantern colonized by obligate Photobacterium symbionts; muscular shutters modulate its 475 nm glow to mimic drifting planktonic prey.',
        xPercent: 19,
        yPercent: 45,
      },
      {
        id: 'angler-illicium',
        label: 'Illicium Dorsal Spine',
        detail:
          'A modified first dorsal fin ray projecting forward from the cranium, articulating the esca smoothly above the jaw line.',
        xPercent: 38,
        yPercent: 32,
      },
      {
        id: 'angler-fangs',
        label: 'Inward-Recurved Translucent Fangs',
        detail:
          'Depressible glass-like teeth angled backward so prey can enter the oral cavity effortlessly yet cannot retreat once the jaw snaps shut.',
        xPercent: 40,
        yPercent: 56,
      },
      {
        id: 'angler-stomach',
        label: 'Distensible Elastic Stomach',
        detail:
          'Thin, hyper-expansible abdominal wall enabling a single meal up to twice the predator’s own length to sustain months between encounters.',
        xPercent: 64,
        yPercent: 64,
      },
    ],
  },
  {
    kind: 'specimen',
    id: 'giant-squid',
    name: 'Giant Squid',
    scientificName: 'Architeuthis dux',
    zoneId: 'midnight',
    depthMeters: 2350,
    habitatMinDepthMeters: 1200,
    habitatMaxDepthMeters: 3500,
    coordinates: "11°22.8'N 142°35.8'E",
    horizontalPercent: 74,
    accentHex: '#FF2A85',
    pressureTolerance: '120 – 350 ATM',
    bioluminescenceWavelengthNm: null,
    opticalSignature: '27 cm Photon-Gathering Eyes (Low-Light Hunter)',
    sizeSpec: '10 – 13 m total length',
    bioluminescentCueIntensity: 0.45,
    maxDriftPx: 28,
    fieldNote:
      'Glimpsed briefly along the bathypelagic canyon wall, Architeuthis dux balances its immense mass using ammonium chloride solution stored inside muscular tissue rather than an air bladder. Its eyes—nearly the diameter of dinner plates—did not evolve to read sunlight, but to detect the faint bioluminescent wakes stirred by hunting sperm whales from over a hundred meters away.',
    callouts: [
      {
        id: 'squid-eyes',
        label: '27 cm Optical Spheres',
        detail:
          'Among the largest visual organs ever evolved, providing wide-aperture sensitivity tuned specifically to blue-green deep-sea bioluminescent disturbances.',
        xPercent: 48,
        yPercent: 42,
      },
      {
        id: 'squid-clubs',
        label: 'Serrated Feeding Tentacle Clubs',
        detail:
          'Two elongated strike tentacles tipped with swiveling chitinous sucker rings lined in sharp denticles for seizing bathypelagic prey.',
        xPercent: 24,
        yPercent: 72,
      },
      {
        id: 'squid-beak',
        label: 'Chitinous Parrot Beak',
        detail:
          'Hardened dark organic mandibles nested inside the buccal mass, capable of shearing dense muscle and bone into shreds for the narrow esophagus.',
        xPercent: 46,
        yPercent: 56,
      },
      {
        id: 'squid-mantle',
        label: 'Ammonia-Buoyed Mantle & Siphon',
        detail:
          'Torpedo-shaped mantle cavity pressurized for directional jet propulsion while paired lateral fins provide subtle low-energy trimming.',
        xPercent: 72,
        yPercent: 50,
      },
    ],
  },
  {
    kind: 'artifact',
    id: 'deep-tow-sonar-array',
    name: 'Lost Deep-Tow Sonar Array',
    zoneId: 'midnight',
    depthMeters: 2750,
    coordinates: "11°22.9'N 142°35.0'E",
    horizontalPercent: 24,
    accentHex: '#00F5D4',
    classificationTag: 'SONAR HARDWARE',
    originYear: '1998 (Mariana Trench Survey)',
    statusSpec: 'Parted Armored Tether · Acoustic Beacon Silent',
    pressureEnvironment: '272 ATM',
    dimensionsSpec: '2.4 m titanium sled · 380 kg',
    fieldNote:
      'Snagged on a basalt escarpment during a late-1990s high-resolution bathymetric survey, this deep-towed side-scan sonar sled parted its fiber-optic armored tow cable under tension. Resting cantilevered over the trench slope at 272 atmospheres, its yellow syntactic-foam collar remains intact beneath a fine dusting of bathypelagic silt.',
    callouts: [
      {
        id: 'array-transducers',
        label: 'Dual Side-Scan Transducer Staves',
        detail:
          'Port and starboard piezoelectric acoustic arrays formerly operated at 120 kHz to resolve sub-meter volcanic fissures along the trench wall.',
        xPercent: 50,
        yPercent: 64,
      },
      {
        id: 'array-foam',
        label: 'Syntactic Foam Buoyancy Hood',
        detail:
          'Hollow glass microspheres suspended in high-modulus epoxy resin engineered to withstand crushing bathypelagic pressure without imploding.',
        xPercent: 54,
        yPercent: 30,
      },
      {
        id: 'array-tether',
        label: 'Parted Armored Tow Bridle',
        detail:
          'Frayed galvanized steel strands and severed optical core marking the point where snag loads exceeded winch break strength.',
        xPercent: 22,
        yPercent: 46,
      },
    ],
  },
  {
    kind: 'specimen',
    id: 'giant-siphonophore',
    name: 'Giant Siphonophore',
    scientificName: 'Praya dubia',
    zoneId: 'midnight',
    depthMeters: 3200,
    habitatMinDepthMeters: 1000,
    habitatMaxDepthMeters: 4000,
    coordinates: "11°23.0'N 142°35.5'E",
    horizontalPercent: 66,
    accentHex: '#FF2A85',
    pressureTolerance: '100 – 400 ATM',
    bioluminescenceWavelengthNm: 480,
    opticalSignature: '480 nm Colonial Curtain Pulse',
    sizeSpec: '30 – 40 m colonial chain',
    bioluminescentCueIntensity: 0.88,
    maxDriftPx: 22,
    fieldNote:
      'Drifting across the lower Midnight stratum like a living constellation, Praya dubia is not a single organism but a genetically unified colony of thousands of specialized zooids strung along a delicate central stem. Longer than a blue whale yet barely thicker than a wrist, it hangs a glowing curtain of paralyzing tentacles across the current to ambush passing bathypelagic crustaceans and prey.',
    callouts: [
      {
        id: 'siph-nectophores',
        label: 'Paired Nectophore Swimming Bells',
        detail:
          'Two synchronized muscular bells at the colony apex that pulse in gentle alternation to tow the entire 40-meter chain across open water.',
        xPercent: 24,
        yPercent: 30,
      },
      {
        id: 'siph-stem',
        label: 'Siphosome Zooid Stem',
        detail:
          'A continuous hollow gastrovascular cord distributing digested nutrients and coordinated neural impulses from feeding zooids along the entire colony.',
        xPercent: 52,
        yPercent: 48,
      },
      {
        id: 'siph-curtain',
        label: 'Venomous Tentilla Curtain',
        detail:
          'Hundreds of fine fishing filaments armed with potent nematocyst batteries that paralyze bathypelagic prey on contact.',
        xPercent: 62,
        yPercent: 74,
      },
      {
        id: 'siph-bracts',
        label: 'Bioluminescent Protective Bracts',
        detail:
          'Gelatinous translucent shields flanking each zooid cluster that propagate rhythmic waves of blue-cyan and coral luminescence when disturbed.',
        xPercent: 76,
        yPercent: 36,
      },
    ],
  },
  {
    kind: 'specimen',
    id: 'atolla-alarm-jellyfish',
    name: 'Atolla Alarm Jellyfish',
    scientificName: 'Atolla wyvillei',
    zoneId: 'abyssal',
    depthMeters: 4450,
    habitatMinDepthMeters: 3500,
    habitatMaxDepthMeters: 5500,
    coordinates: "11°23.2'N 142°35.7'E",
    horizontalPercent: 34,
    accentHex: '#FF2A85',
    pressureTolerance: '345 – 545 ATM',
    bioluminescenceWavelengthNm: 470,
    opticalSignature: '470 nm Burglar-Alarm Ring + Crimson Camouflage',
    sizeSpec: '10 – 15 cm coronal bell',
    bioluminescentCueIntensity: 0.92,
    maxDriftPx: 24,
    fieldNote:
      'At 4,450 meters, red wavelengths have long since vanished from the ocean, rendering Atolla wyvillei’s deep crimson pigmentation nearly invisible under natural blue bioluminescence. Yet when seized by a predator, this coronate medusa unleashes its signature burglar-alarm display — a rotating pinwheel of 470 nm flashes designed to attract an even larger predator to interrupt the attack.',
    callouts: [
      {
        id: 'atolla-ring',
        label: 'Coronal Burglar-Alarm Ring',
        detail:
          'Circular wave of intense 470 nm blue bioluminescence sweeping smoothly around the bell margin, visible across tens of meters of abyssal ink.',
        xPercent: 50,
        yPercent: 36,
      },
      {
        id: 'atolla-bell',
        label: 'Light-Absorbing Crimson Bell',
        detail:
          'Porphyrin-rich scarlet tissue that absorbs blue searchlight emissions from deep-sea hunters, masking both the medusa and any glowing prey inside its gut.',
        xPercent: 50,
        yPercent: 24,
      },
      {
        id: 'atolla-trailing',
        label: 'Hypertrophied Trailing Tentacle',
        detail:
          'One dramatically elongated tentacle trailing several body lengths behind the bell to snare drifting deep-sea crustaceans.',
        xPercent: 72,
        yPercent: 78,
      },
      {
        id: 'atolla-pedalia',
        label: 'Grooved Pedalia & Marginal Lobes',
        detail:
          'Fluted gelatinous buttresses encircling the coronal furrow that stiffen the bell against high-pressure propulsion strokes.',
        xPercent: 28,
        yPercent: 52,
      },
    ],
  },
  {
    kind: 'artifact',
    id: 'black-smoker-vent',
    name: 'Black Smoker Hydrothermal Vent',
    zoneId: 'abyssal',
    depthMeters: 5650,
    coordinates: "11°23.4'N 142°35.2'E",
    horizontalPercent: 70,
    accentHex: '#FF2A85',
    assetPath: '/assets/hydrothermal-vent.png',
    classificationTag: 'HYDROTHERMAL GEOLOGY',
    originYear: 'Active Back-Arc Fissure (~12,000 BP)',
    statusSpec: 'Superheated Mineral Plume · 380°C Orifice',
    pressureEnvironment: '558 ATM',
    dimensionsSpec: '14 m polymetallic sulfide chimney',
    fieldNote:
      'Rising abruptly from the cold abyssal plain where seawater permeates cracked oceanic crust toward sub-seafloor magma, this towering sulfide chimney jets 380°C mineral-laden fluid that never boils under 558 atmospheres of hydrostatic pressure. Instant chilling precipitates dense clouds of iron and copper sulfides while fueling a sunlight-independent chemosynthetic oasis.',
    callouts: [
      {
        id: 'vent-orifice',
        label: 'Superheated 380°C Plume Orifice',
        detail:
          'Vent throat where acidic geothermal fluid meets near-freezing 2°C abyssal water, flashing dissolved iron, zinc, and copper into dark sulfide smoke.',
        xPercent: 52,
        yPercent: 24,
      },
      {
        id: 'vent-chimney',
        label: 'Polymetallic Sulfide Chimney Flue',
        detail:
          'Porous layered edifice of anhydrite, pyrite, and chalcopyrite accreting vertically around the ascending hydrothermal conduit.',
        xPercent: 50,
        yPercent: 54,
      },
      {
        id: 'vent-mat',
        label: 'Chemosynthetic Microbial Apron',
        detail:
          'Hydrogen-sulfide-oxidizing bacterial mats colonizing the warm mineral talus, forming the primary trophic foundation without a single photon of sunlight.',
        xPercent: 34,
        yPercent: 80,
      },
    ],
  },
  {
    kind: 'specimen',
    id: 'mariana-snailfish',
    name: 'Mariana Snailfish',
    scientificName: 'Pseudoliparis swirei',
    zoneId: 'hadal',
    depthMeters: 8150,
    habitatMinDepthMeters: 6800,
    habitatMaxDepthMeters: 8200,
    coordinates: "11°23.6'N 142°35.4'E",
    horizontalPercent: 36,
    accentHex: '#00F5D4',
    pressureTolerance: '670 – 810 ATM',
    bioluminescenceWavelengthNm: null,
    opticalSignature: 'Translucent Unpigmented Dermis (TMAO Stabilized)',
    sizeSpec: '18 – 28 cm scaleless body',
    bioluminescentCueIntensity: 0.38,
    maxDriftPx: 25,
    fieldNote:
      'Patrolling the steep hadal walls near the biochemical ceiling for vertebrate survival, the Mariana snailfish is the apex predator of its trench stratum. Scaleless, unpigmented, and buoyed by watery gelatinous tissue, its cells concentrate trimethylamine N-oxide (TMAO) to stop proteins from folding under more than 800 atmospheres of crushing pressure.',
    callouts: [
      {
        id: 'snailfish-skull',
        label: 'Unfused Cartilaginous Cranium',
        detail:
          'Open cranial sutures and weakly ossified bones equalize internal and external hydrostatic pressure across the skull without structural fracture.',
        xPercent: 32,
        yPercent: 40,
      },
      {
        id: 'snailfish-gel',
        label: 'Subdermal Gelatinous Matrix',
        detail:
          'High-water-content tissue sheath replacing dense swim-bladder and heavy musculature to provide zero-cost buoyancy along the trench slopes.',
        xPercent: 62,
        yPercent: 44,
      },
      {
        id: 'snailfish-tmao',
        label: 'TMAO Cellular Piezolyte Shield',
        detail:
          'Elevated intracellular trimethylamine N-oxide stabilizes enzyme shape against extreme pressure — reaching its physiological osmotic limit near 8,200 meters.',
        xPercent: 48,
        yPercent: 56,
      },
      {
        id: 'snailfish-disc',
        label: 'Ventral Pelvic Suction Disc',
        detail:
          'Fused pelvic fins allowing brief station-keeping near hadal amphipod swarms along rocky trench ledges.',
        xPercent: 38,
        yPercent: 66,
      },
    ],
  },
  {
    kind: 'artifact',
    id: 'trieste-1960-marker',
    name: 'Trieste 1960 Descent Marker',
    zoneId: 'hadal',
    depthMeters: 10916,
    coordinates: "11°22.4'N 142°35.5'E",
    horizontalPercent: 58,
    accentHex: '#FFE5B4',
    classificationTag: 'HISTORICAL MONUMENT',
    originYear: 'January 23, 1960',
    statusSpec: 'In-situ Challenger Deep Datum',
    pressureEnvironment: '1,078 ATM',
    dimensionsSpec: '1.2 m weighted titanium-steel datum plaque',
    fieldNote:
      'On January 23, 1960, Jacques Piccard and U.S. Navy Lieutenant Don Walsh descended aboard the bathyscaphe Trieste into the chalky diatomaceous ooze of Challenger Deep, enduring 1,078 atmospheres inside a forged Krupp steel pressure sphere. This weighted commemorative datum marks humanity’s first eyewitness arrival at the deepest point of Earth’s oceans.',
    callouts: [
      {
        id: 'trieste-plaque',
        label: 'Engraved Bathyscaphe Datum Plate',
        detail:
          'Corrosion-resistant alloy marker recording the January 23, 1960 touchdown coordinates, depth calibration, and crew of the bathyscaphe Trieste.',
        xPercent: 50,
        yPercent: 40,
      },
      {
        id: 'trieste-ballast',
        label: 'Iron Ballast Shot Scatter',
        detail:
          'Pellets of electromagnetic iron shot jettisoned during the 1960 ascent to initiate buoyancy return from the Challenger Deep basin.',
        xPercent: 72,
        yPercent: 72,
      },
      {
        id: 'trieste-ooze',
        label: 'Hadal Diatomaceous Ooze',
        detail:
          'Pale ivory sediment composed of siliceous microscopic plankton shells accumulated over millennia across the calm trench floor.',
        xPercent: 30,
        yPercent: 78,
      },
    ],
  },
] as const;

const CONTACT_BY_ID = new Map<string, SonarContact>(
  SONAR_CONTACTS.map((contact) => [contact.id, contact]),
);

export function isSonarContactId(value: unknown): value is SonarContactId {
  return typeof value === 'string' && CONTACT_BY_ID.has(value);
}

export function getSonarContactById(id: SonarContactId | string): SonarContact | undefined {
  return CONTACT_BY_ID.get(id);
}
