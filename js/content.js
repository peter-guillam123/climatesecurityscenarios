// Everything the game says that comes from the report.
//
// Source: Laybourn L, Cox T, Abrams J F, Milkoreit M, Jonusas D, De Meyer K
// (2026) Gaming Overshoot: Insights from scenario exercising acute
// climate-security risks. Published under CC BY-NC 4.0.
//
// Text marked "verbatim" is quoted exactly. Nothing here is invented: if the
// report does not say it, it is not in this file.

export const REPORT = {
  title: 'Gaming Overshoot',
  subtitle: 'Insights from scenario exercising acute climate-security risks',
  authors: 'Laurie Laybourn, Theo Cox, Jesse F. Abrams, Manjana Milkoreit, Daniel Jonusas and Kris De Meyer',
  citation:
    'Laybourn L, Cox T, Abrams J F, Milkoreit M, Jonusas D, De Meyer K (2026) Gaming Overshoot: Insights from scenario exercising acute climate-security risks.',
  url: 'https://www.scri.org.uk/resilience-games',
  urlLabel: 'scri.org.uk/resilience-games',
  licence: 'Creative Commons Attribution-NonCommercial 4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
};

// The four steps of the conveyor, verbatim from the report's figure
// (a simplified representation credited to NASA).
export const CONVEYOR_STEPS = [
  { n: 1, at: [-44, 44.5], text: 'Warm, salty water flows northward from tropics as surface current', tone: 'warm' },
  { n: 2, at: [-51, 57.5], text: 'Salty water cools, becomes more dense, and sinks', tone: 'cold' },
  { n: 3, at: [-63, 28], text: 'Cold, deep water current flows south', tone: 'cold' },
  { n: 4, at: [-4, -24], text: 'Eventually the water gets pulled back to the surface, and begins to flow northward again', tone: 'warm' },
];

// The three stages, verbatim.
export const STAGES = [
  {
    id: 'respond',
    n: 1,
    name: 'Respond',
    task: 'Manage the near-term threats posed by an accelerated weakening of the AMOC.',
  },
  {
    id: 'ready',
    n: 2,
    name: 'Ready',
    task: 'Contend with the potential for the AMOC to fully shut down, exploring both how this could be prevented and contingencies for if it did occur.',
  },
  {
    id: 'reconcile',
    n: 3,
    name: 'Reconcile',
    task: 'Develop a synthesis, reconciling actions across the three poles: protecting populations from near-term weakening, preventing further weakening, and contingency planning for a shutdown.',
  },
];

// The two expert briefings, verbatim.
export const BRIEFINGS = {
  initial: {
    title: 'Expert group: initial findings',
    text: 'It is likely that a major driver of the unexpected extreme weather events in recent years has been the unexpectedly rapid weakening of the Atlantic Meridional Overturning Circulation (or ‘AMOC’). Modelling has projected that the AMOC will continue to weaken substantially and could be reduced in strength by 30% over the next two decades to 2050. This will result in escalating extreme episodes, many of which go beyond what was anticipated as a result of general climate change. Impact information will be shared with governments. Action to protect populations is of critical priority.',
  },
  tipping: {
    title: 'Expert group: the tipping point',
    text: 'A ‘tipping point’ is the point beyond which a system switches into a new state, with potentially irreversible consequences, like a chair tipping back. There is evidence that a tipping point exists for the AMOC: the point after which a shutdown trajectory is ‘locked in’ and the circulation is destined to shut down. This point cannot be identified with any confidence.',
  },
};

// The regions on the two impact maps. Intensity runs from 1 (serious) to
// 4 (catastrophic), read off the report's bars. "Intensity ratings are
// indicative." Impact lines are verbatim.
//   mid = "Impacts around mid-century" (AMOC 30% weaker)
//   end = "Impacts through century's end" (AMOC 80% weaker)
export const REGIONS = [
  {
    id: 'northAtlantic',
    name: 'North Atlantic',
    view: { center: [-36, 50], zoom: 1.5 },
    mid: { level: 1, lines: ['Fishing waters shift; tension between neighbouring states; economic disruption'] },
    end: { level: 4, lines: ['Marine biomass collapse, critically impacting fish stocks; sea ice expansion hampering trade routes'] },
  },
  {
    id: 'europe',
    name: 'Europe',
    view: { center: [9, 51], zoom: 1.75 },
    mid: {
      level: 2,
      lines: [
        'Extreme winter cold',
        'Worsening winter storms and floods',
        'Worsening global heating-driven summer heat and drying',
        'Agriculture significantly impacted',
      ],
    },
    end: {
      level: 4,
      lines: [
        'Escalation in winter cold',
        'Worsening global heating-driven summer heat extremes',
        'Deeper, more frequent drought',
        'Rising seas threaten North Sea ports',
        'Agriculture devastated',
      ],
    },
  },
  {
    id: 'usEastCoast',
    name: 'US East Coast',
    view: { center: [-72, 35], zoom: 1.75 },
    mid: { level: 1, lines: ['Greater flooding and storm-surge risk; infrastructure and insurability at risk'] },
    end: { level: 3, lines: ['Sea-level rise and larger storm surges'] },
  },
  {
    id: 'centralAmerica',
    name: 'Central America and Mexico',
    view: { center: [-96, 20], zoom: 1.75 },
    mid: { level: 2, lines: ['Increased drought and wildfire risk degrades agriculture, water and health security'] },
    end: { level: 3, lines: ['Repeated, severe drought, wildfire and megafire risk'] },
  },
  {
    id: 'westCentralAfrica',
    name: 'West and Central Africa',
    view: { center: [3, 10], zoom: 1.6 },
    mid: { level: 3, lines: ['Monsoon weakens, threatening food security and regional stability'] },
    end: {
      level: 4,
      lines: ['Monsoon collapse cannot be ruled out: widespread desertification, severe disruption to farming'],
    },
  },
  {
    id: 'southAsia',
    name: 'South Asia',
    view: { center: [79, 22], zoom: 1.6 },
    mid: { level: 2, lines: ['Monsoon weakens; significant threats to food and water security'] },
    end: { level: 4, lines: ['Falls in precipitation, critically disrupting farming'] },
  },
  {
    id: 'eastAsia',
    name: 'East Asia',
    view: { center: [112, 31], zoom: 1.6 },
    mid: null, // not on the mid-century map
    end: { level: 3, lines: ['Reduced crop suitability for wheat, maize and rice regions'] },
  },
  {
    id: 'southAmerica',
    name: 'South America',
    view: { center: [-56, -23], zoom: 1.6 },
    mid: { level: 2, lines: ['Hotter, drier La Plata summers impact food security'] },
    end: { level: 3, lines: ['Significant reductions in crop suitability for globally important maize-growing regions'] },
  },
  {
    id: 'worldwide',
    name: 'Worldwide',
    view: { center: [-28, 22], zoom: 1 },
    mid: { level: 1, lines: ['Regional impacts on food systems have consequences for global food security.'] },
    end: {
      level: 4,
      lines: [
        'Global food-system shock: the proportion of suitable land for growing wheat and maize could halve, with losses also being felt in major rice growing regions. These impacts could create acute shocks across trade, security and financial stability.',
      ],
    },
  },
];

// The scenario timeline, verbatim from the report's sidebar.
export const TIMELINE = [
  { when: '2026/27', what: 'An unprecedented El Niño brings food security shocks globally.' },
  { when: 'Winter 2030/31', what: 'Europe experiences a severe cold snap.' },
  { when: '2031', what: 'An expert group presents its initial findings in a private briefing to government officials.' },
  { when: '2031', what: 'Governments establish AMOC task forces to determine strategy.' },
];

// The pathways graph, verbatim labels.
export const PATHWAYS = {
  open: {
    title: 'Without a tipping point, a shutdown can be avoided',
    options: [
      { id: 'forestalled', label: 'Forestalled', control: 'Rapid action', text: 'Rapid action can stabilise the slowdown and avoid shutdown altogether' },
      { id: 'offramp', label: 'Off-ramp', control: 'Late action', text: 'Late action can still avoid shutdown' },
      { id: 'shutdown', label: 'Shutdown', control: 'No action', text: 'Failure to act leads to shutdown at some point' },
    ],
  },
  locked: {
    title: 'Once a tipping point is passed, there are no off-ramps',
    text: 'Once the tipping point is passed, the decline sustains itself and later action cannot reverse it',
    risk: 'The tipping point may already have been passed, and the risk of passing it grows the longer action is delayed',
    shade: 'Deeper shade: greater risk that the tipping point has been passed',
  },
  credit: 'Schematic, redrawn from the graph used in the exercises. Pathways are illustrative. Not to scale.',
};

// How society reacts once the tipping point is public. Each line is the
// scenario's own wording, trimmed where one sentence held two reactions.
export const REACTIONS = [
  { tag: 'Doubt', quote: 'Some disbelieve the science while others take it seriously' },
  { tag: 'Money', quote: 'Some investors and insurers rapidly shift money and coverage away from affected regions' },
  { tag: 'Protest', quote: 'There is an increase in disruption to fossil fuel production, as some citizens take it upon themselves to try and actively avoid a tipping point' },
  { tag: 'Retreat', quote: 'Some people are more pessimistic, electing to prepare for the consequences of an AMOC shutdown' },
  { tag: 'Geoengineering', quote: 'There is also growing clamour for the use of unproven solar radiation modification (SRM) technologies to intervene purposely and directly in the climate system in an attempt to avoid a tipping point' },
];

// "Two broad approaches", verbatim from the report's sidebar.
export const APPROACHES = [
  {
    when: 'If the tipping point has not already been passed',
    then: 'Emergency preventative action must be taken. This must be rapid and near-term.',
    pole: 'Prevent',
  },
  {
    when: 'If the tipping point has already been passed or will be in the future',
    then: 'Contingency planning is needed to handle the consequences.',
    pole: 'Prepare',
  },
];

// The no-regret table, verbatim. "Source: actions identified by exercise
// participants".
export const NO_REGRET = [
  {
    action: 'Improving the insulation of homes and electrifying heating',
    protect: 'Reduces vulnerability to the extreme cold that could affect northwestern Europe',
    prevent: 'Cuts the emissions that are driving the weakening',
  },
  {
    action: 'Distributed energy systems built around renewables, storage, and interconnection',
    protect: 'More resilient to supply shocks',
    prevent: 'Less carbon intensive',
  },
  {
    action: 'Diversifying food production and diets and reducing waste',
    protect: 'Limits exposure to harvest failures and shifting rainfall',
    prevent: 'Lowers agricultural emissions and frees up land to store carbon',
  },
  {
    action: 'Restoring peatlands, wetlands, and saltmarshes',
    protect: 'Reduces flood risk along Atlantic coasts',
    prevent: 'Sequesters carbon',
  },
  {
    action: 'Sustained ocean observation',
    protect: 'Provides early warning to inform preparedness',
    prevent: 'Strengthens the evidence for accelerating mitigation',
  },
  {
    action: 'International cooperation',
    protect: 'Needed to manage cascading impacts',
    prevent: 'Needed to deliver deep emissions cuts and establish effective governance of solar radiation modification technologies',
  },
];

// "A common destination of impact", verbatim from the report's diagram.
export const CASCADE = [
  {
    title: 'First-order physical impacts',
    items: ['Food production', 'Public health', 'Water availability'],
  },
  {
    title: 'Cascading impacts',
    items: [
      'Fragmentation of supply chains and dislocations of trade',
      'Financial crises and widespread economic instability',
      'Geopolitical competition and conflict dynamics',
      'Forced displacement and extreme multiplication of humanitarian demands',
      'A breakdown in trust and government legitimacy',
    ],
  },
  {
    title: 'The erosion of the ability to act',
    items: [
      'Threats to fiscal capacity',
      'Reduced opportunities for international cooperation',
      'The social licence of the state undermined',
    ],
  },
];

// The eight insights. Headings are verbatim. "found" paraphrases the report
// closely; "quote" is exact.
export const INSIGHTS = [
  {
    n: 'i',
    id: 'geography',
    title: 'AMOC dramatically shifts the global geography of climate risk',
    found: [
      'Acute European cooling is not what current climate scenarios expect. So the impacts were often beyond what participants routinely consider in climate risk assessment, planning and civil contingencies.',
      'Many remarked on how severe and lasting the shocks would be across the global north. That upended an assumption: that the most acute climate risks fall largely on the global south.',
      'But it was not only a story about the north. Participants found it is as much about the monsoons, which would escalate the threats facing countries across the tropics and the wider southern hemisphere. The knock-on effects would spread worldwide, “leaving no society or system untouched”.',
    ],
    quote: 'AMOC shutdown was seen as a dramatic and in some cases catastrophic escalation of the threat posed by climate change across the world.',
    note: 'Views differed by place. Some in Northern Europe saw the consequences “as overwhelming if not existential for their way of life”. The briefings held little impact evidence for North America, and participants there weighed the risk accordingly.',
  },
  {
    n: 'ii',
    id: 'ability',
    title: 'The greatest risks are to the ability to act',
    found: [
      'Participants kept coming back to the knock-on effects. They expected these to be even more disruptive than the direct hits to food, health and water.',
      'When they followed the chains to the end, they often arrived at the same place: governments losing the ability to act, just as action mattered most.',
      'Damage to nature was corrosive too. Monsoon change and acute cooling would hit farming at home, leaving less to fall back on when food shocks arrive from abroad.',
    ],
    quote: 'These cascading impacts would be concurrent, compounding, and occur internationally.',
  },
  {
    n: 'iii',
    id: 'sense',
    title: 'Making sense of these risks will be critical to navigating them',
    found: [
      'People expect climate change to bring heat. Extreme cold runs against that, and participants thought it could cause confusion, alongside shock at the scale of what was unfolding.',
      'That hands some political actors an opening: argue that a cooling region proves climate change is not the problem, and that the priority should be to protect people at home rather than contribute to global mitigation.',
      'So many participants put making sense of events near the top of the list: risk assessments that speak to different audiences, and public information campaigns long before the changes play out. Some doubted scientists would agree enough to give one clear statement, which makes authoritative assessment under uncertainty all the more important.',
    ],
    quote: 'Unexpected impacts will create possibilities for political actors to derail decarbonisation.',
  },
  {
    n: 'iv',
    id: 'noregret',
    title: 'No-regret options enable both protection and prevention',
    found: [
      'Participants found a large overlap between actions that protect people from a weaker AMOC and actions that help forestall a shutdown.',
      'They called many of these no-regret options: useful whatever the AMOC does, and whether or not a tipping point has been passed.',
      'Having so many of them helped. It gave people the confidence to decide under deep uncertainty. The overlaps were clearest for the direct impacts, and less so for the knock-on effects.',
    ],
    quote: 'No-regret actions were useful no matter the scenario of AMOC change.',
  },
  {
    n: 'v',
    id: 'common',
    title: 'Capabilities for handling dramatic AMOC change are common to other overshoot scenarios',
    found: [
      'Many of the actions would be worth having even if the AMOC never weakens dramatically. Insulation, heat pumps and restoring nature are the well-known ones.',
      'The exercise also turned up less obvious capabilities that any world above 1.5°C may need: ways to keep international cooperation alive, and ways to pay for rapid decarbonisation and huge adaptation at the same time.',
      'A few were particular to this scenario.',
    ],
    lists: [
      {
        title: 'Common to other overshoot scenarios',
        items: [
          'Mitigation actions that are co-beneficial for adaptation',
          'Mechanisms for international cooperation that could reduce the risk of decarbonisation becoming derailed',
          'Fiscal and monetary coordination to meet the saturating demands on public finances',
        ],
      },
      {
        title: 'Might be unique to a scenario of dramatic AMOC change',
        items: [
          'Expanding icebreaker capabilities in northwestern Europe',
          'The large-scale expansion of indoor agriculture as a means to manage threats from extreme cold',
        ],
      },
    ],
  },
  {
    n: 'vi',
    id: 'imagination',
    title: 'It is easier to close the imagination gap for risks than for action',
    found: [
      'The exercises helped people picture the risks: sudden change, knock-on effects, damage that cannot be undone.',
      'Picturing a response on the same scale was harder. Participants named rapid decarbonisation and carbon removals as critical to preventing a shutdown, at a far greater pace and scale than today. Plotting a plausible route there proved difficult.',
      'The authors think limited time was part of it. A longer exercise with a wider mix of people might find more. The gap was narrower for emergency adaptation and civil contingency measures.',
    ],
    quote: 'The exercises often struggled to identify actions that were commensurate with the scale of the challenge.',
  },
  {
    n: 'vii',
    id: 'institutions',
    title: 'Institutions are not designed to meaningfully act on these challenges',
    found: [
      'It was unclear who “owned” AMOC risk in a given organisation, or where in government responsibility for Earth-system-scale risks lay.',
      'Participants found a mismatch between these risks and how institutions work: their priorities, planning horizons and habits of mind. Those from defence settings noted that climate risks can often only be engaged with in terms of strategic advantage.',
      'A consistent theme was the need for a strategic assessment and planning function that can work at the scale of these risks. Many doubted it could happen soon, given competing priorities.',
    ],
    quote: 'The need for a strategic assessment and planning function within organisations – and particularly in governments – that can operate at the scale of Earth-system-driven risks.',
  },
  {
    n: 'viii',
    id: 'exercising',
    title: 'Exercising overshoot risks brings us closer to realising Earth-system-scale strategy',
    found: [
      'The dynamics the exercise surfaced are not special to the AMOC. Sudden and irreversible change, knock-on effects and threats to the ability to act will need managing in any future above 1.5°C.',
      'The authors found the method works. But the exercises also made clear how far there is to go before governments act on any of it.',
    ],
    quote: 'Scenario exercising is effective for developing understanding of, and agency in response to, Earth-system-scale risks.',
    lists: [
      {
        title: 'The exercises served multiple purposes',
        items: [
          'Enabling participants to better understand risks',
          'Helping identify actions in response to these risks',
          'A third purpose emerged: undertaking the exercise was itself a method of risk assessment',
        ],
      },
    ],
  },
];

// The time period problem, verbatim from the report's sidebar.
export const TIME_PROBLEM = [
  { who: 'AMOC', span: 'Relatively long time periods, which span many decades' },
  { who: 'Political cycles and discourse', span: 'Measured in years, if not hours' },
];

// The 27 recommendations, verbatim.
export const REC_AREAS = [
  { id: 'prevent', name: 'Prevent', aim: 'Slow further AMOC weakening and prevent a shutdown.' },
  { id: 'protect', name: 'Protect', aim: 'Enlarge the scope of adaptation planning.' },
  { id: 'monitor', name: 'Monitor', aim: 'Improve monitoring to aid both prevention and protection.' },
  { id: 'practise', name: 'Practise', aim: 'Expand scenario exercising as a method to support all these areas.' },
];

export const REC_GROUPS = [
  { id: 'gov', name: 'Governments' },
  { id: 'hum', name: 'Humanitarian organisations' },
  { id: 'res', name: 'Researchers' },
];

export const RECS = [
  { n: 1, area: 'prevent', groups: ['gov'], text: 'Explicitly incorporate the risk of AMOC shutdown and other Earth-system-scale risks into plans for reducing emissions, including the Global Stocktake and the next round of Nationally Determined Contributions (NDCs), and into plans to limit both the rate of warming and the duration of overshoot above 1.5°C.' },
  { n: 2, area: 'prevent', groups: ['hum'], text: 'Bring evidence of the humanitarian risks of AMOC change when articulating the need for rapid emissions reductions.' },
  { n: 3, area: 'prevent', groups: ['res'], text: 'Quantify how AMOC risk might alter remaining carbon budgets, mitigation pathways, and policy strategies.' },
  { n: 4, area: 'prevent', groups: ['res'], text: 'Examine how the disruption caused by dramatic weakening would affect the capacity of societies to keep decarbonising and therefore avoid a shutdown, and explore response options that can maintain agency.' },
  { n: 5, area: 'protect', groups: ['gov'], text: 'Identify or dedicate responsible authorities and corresponding mandates for dealing with AMOC risk and other Earth-system-scale risks, including the creation of cross-departmental coordination bodies.' },
  { n: 6, area: 'protect', groups: ['gov'], text: 'Open formal dialogues on AMOC risk at different scales: for example, among the UK, the Nordic countries and the EU, and between Europe and Africa through the AU–EU partnership, recognising the common risks that AMOC change poses to both continents. In time, expand these to cover other Earth-system-scale risks.' },
  { n: 7, area: 'protect', groups: ['gov'], text: 'Stress-test national adaptation plans against a major AMOC weakening storyline alongside standard warming trajectories.' },
  { n: 8, area: 'protect', groups: ['gov'], text: 'Run public information campaigns on risks that become material above 1.5°C, so that these are well socialised long before they play out. Build these on authoritative risk assessments and explain impacts that run counter to public expectations of climate change, such as extreme cold.' },
  { n: 9, area: 'protect', groups: ['hum'], text: 'Add Earth system tipping scenarios to strategic foresight and long-range planning, and to the regular simulation exercises that test anticipatory action plans, as part of a wider expansion in overshoot-specific scenario exercising.' },
  { n: 10, area: 'protect', groups: ['hum'], text: 'Review anticipatory action triggers and financing rules that rest on historical baselines, so that they remain valid if the baseline itself shifts.' },
  { n: 11, area: 'protect', groups: ['hum'], text: 'Plan for scenarios in which traditional donor regions are in crisis at the same time as recipient regions, and diversify financing accordingly.' },
  { n: 12, area: 'protect', groups: ['res'], text: 'Produce transient, decade-by-decade regional climate scenarios that combine AMOC weakening with continued global warming, as the physical basis for impact studies and storylines.' },
  { n: 13, area: 'protect', groups: ['res'], text: 'Prioritise decision-useful impact studies for food, financial stability, energy, health, infrastructure, and public finances, and the interactions between these sectors, including economic analysis that goes beyond temperature-based damage functions to capture a wide range of cascading, compounding, and concurrent impacts. Work with end users to ensure research questions and presentation of results maximise decision utility.' },
  { n: 14, area: 'protect', groups: ['res'], text: 'Explore the role that solar radiation modification technologies might play and the legal, policy, diplomatic, and other considerations that are critical to such issues, supported by transparent and responsible funding.' },
  { n: 15, area: 'monitor', groups: ['gov'], text: 'Fund the RAPID, OSNAP and other observing arrays as critical infrastructure on a long-term footing, recognising their critical role in situational awareness of Earth-system-scale risks.' },
  { n: 16, area: 'monitor', groups: ['gov'], text: 'Agree in advance what an early warning would trigger, by linking changes to policy responses.' },
  { n: 17, area: 'monitor', groups: ['gov'], text: 'Commission national security assessments of AMOC (and subsystems, such as the potential collapse of deep convection in the North Atlantic subpolar gyre) that consider detailed scenarios of change, use a plausible worst-case ‘what-if’ scenario, and report confidence separately from likelihood, with expert support from agencies.' },
  { n: 18, area: 'monitor', groups: ['gov'], text: 'Undertake an international security assessment conducted collectively by a group of concerned nations across the Euro-Atlantic region, focused on decision-useful impact information.' },
  { n: 19, area: 'monitor', groups: ['hum'], text: 'Establish a standing channel between humanitarian agencies, meteorological services and AMOC early warning programmes.' },
  { n: 20, area: 'monitor', groups: ['res'], text: 'Advance early warning from indicators to an operational system, including research on false alarms, lead times, and what decision-makers need from a warning.' },
  { n: 21, area: 'monitor', groups: ['res'], text: 'Deepen research into AMOC tipping dynamics, including probabilities and determinants, to realise potential reductions in uncertainties.' },
  { n: 22, area: 'practise', groups: ['gov'], text: 'Run AMOC and other Earth-system-risk scenario exercises on a regular cycle, so that learning accumulates and progress can be tested, and do so as part of a wider exercising effort exploring a multiplicity of risks that become material in overshoot. Embed Earth system scenarios in existing national exercising programmes, in reviews of national security risk assessment methods, and in stress testing and exercising by finance ministries, central banks, and regulators on risks to financial stability. This should be part of a wider effort to ensure strategic foresight of Earth system risks is properly embedded across governments, with clear channels connecting it to decision-making, evaluation and impact assessment.' },
  { n: 23, area: 'practise', groups: ['gov'], text: 'Publish the lessons of each exercise and assign an owner to track what is done with them.' },
  { n: 24, area: 'practise', groups: ['gov'], text: 'Connect exercise findings to decision-making: analyse how the risks explored combine and act on one another; stress-test the policy portfolio and long-term fiscal and budgetary commitments against Earth system scenarios each time they are updated; and compare the critical assumptions underlying current strategies with the findings.' },
  { n: 25, area: 'practise', groups: ['gov', 'hum'], text: 'Hold cross-border exercises at Nordic, EU and Europe-Africa level.' },
  { n: 26, area: 'practise', groups: ['res'], text: 'Extend exercising methods to other Earth system risks and to compound scenarios, including subpolar gyre collapse, Amazon dieback and multiple breadbasket failure.' },
  { n: 27, area: 'practise', groups: ['res'], text: 'Maintain an open library of storylines built on the scenarios in recommendation 12, for AMOC and other Earth system risks, for use in exercises, national risk assessments, IPCC assessments, and other key mechanisms. These should be co-designed with officials, reviewed by the scientists whose work they draw on, and updated as that work advances.' },
];
