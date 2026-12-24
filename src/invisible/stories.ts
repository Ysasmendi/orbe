import type { Place } from "../geo.ts"
import { same, t } from "../i18n.ts"
import type { Theme } from "./model.ts"

/** Where each story happens and where its figures come from. The words are
 * in prose.es.ts and prose.en.ts, under the same names. */
export type Story = Place & {
  id: string
  /** Name and address of each source. Orbe's own maps need none. */
  sources: [name: string, url: string][]
}
const at = (id: string, lat: number, lon: number, span: number, ...sources: Story["sources"]): Story => ({
  id,
  lat,
  lon,
  span,
  sources,
})
const wiki = (title: string): [string, string] => [
  same("Wikipedia") + " · " + title.replaceAll("_", " "),
  "https://en.wikipedia.org/wiki/" + title,
]

export const stories: Record<Theme, Story[]> = {
  placas: [
    at("islandia", 64.6, -18.6, 1100, [
      same("Þingvellir"),
      "https://www.thingvellir.is/en/education/nature/tectonic-movements/",
    ]),
    at("siberia", 65.5, 146, 5200),
    at("mar-muerto", 31.3, 35.45, 900, wiki(same("Dead_Sea_Transform"))),
    at("tanganica", -6.2, 29.6, 2300, [
      same("The Geological Society"),
      "https://www.geolsoc.org.uk/science-and-policy/plate-tectonic-stories/east-african-rift-valley/",
    ]),
    at("himalaya", 28.4, 84.6, 3200, [same("USGS"), "https://pubs.usgs.gov/gip/dynamic/himalaya.html"]),
  ],
  vida: [
    at("wallace", -8.6, 115.8, 2600, wiki(same("Wallace_Line"))),
    at("tibet", 28.2, 87.5, 2600),
    at("mexico", 22.5, -101.5, 2900),
    at("panama", 8.9, -80, 2400, [
      same("Smithsonian"),
      "https://insider.si.edu/2016/08/recent-connection-north-south-america-reaffirmed/",
    ]),
    at("gibraltar", 36.05, -5.4, 1100, [same("PNAS"), "https://pmc.ncbi.nlm.nih.gov/articles/PMC1129121"]),
  ],
  climas: [
    at("mediterraneos", 38, 0, 8200, [same("UCLA"), "https://faculty.eeb.ucla.edu/rundel/regions.html"]),
    at("sahel", 14.5, 6, 5600, wiki(same("Sahel"))),
    at("meridiano-100", 40, -100, 3200, [
      same("Lamont-Doherty, Columbia"),
      "https://lamont.columbia.edu/news/100th-meridian-where-great-plains-begin-may-be-shifting",
    ]),
    at("labrador", 53.5, -33, 5200, [
      same("Smithsonian"),
      "https://www.smithsonianmag.com/smart-news/europe-is-warmer-than-canada-because-of-the-gulf-stream-right-not-so-fast-19823546/",
    ]),
    at("todos-los-climas", 38, -108, 6800),
  ],
  cuencas: [
    at("danubio", 46.4, 19.6, 2300, [same("ICPDR"), "https://www.icpdr.org/danube-basin/countries"]),
    at("aran", 42.7, 0.75, 420, wiki(same("Aigualluts"))),
    at("andes", -46.5, -71.6, 1900, [
      same("Cambridge"),
      "https://assets.cambridge.org/97805216/42439/excerpt/9780521642439_excerpt.pdf",
    ]),
    at("congo-nilo", 4.9, 28.4, 1700, wiki(same("Democratic_Republic_of_the_Congo–South_Sudan_border"))),
    at("caspio", 50, 48.5, 4300, wiki(same("Caspian_Sea")), wiki(same("Aral_Sea"))),
  ],
  lenguas: [
    at("euskera", 43.05, -1.6, 620, wiki(same("History_of_the_Basque_language"))),
    at("hungaro", 55, 42, 5600, wiki(same("Ob-Ugric_languages"))),
    at("madagascar", -10, 80, 9500, [
      same("Molecular Biology and Evolution"),
      "https://pmc.ncbi.nlm.nih.gov/articles/PMC4870696",
    ]),
    at("na-dene", 50, -122, 6200, [
      same("Archaeology"),
      "https://archaeology.org/issues/september-october-2020/features/walking-into-new-worlds/",
    ]),
    at("papua", -5.6, 143, 2200, [
      same("Our World in Data"),
      "https://ourworldindata.org/data-insights/papua-new-guinea-has-more-living-languages-than-any-other-country",
    ]),
  ],
  horas: [
    at("china", 36, 100, 6200, [
      same("timeanddate"),
      "https://www.timeanddate.com/time/china/one-time-zone.html",
    ]),
    at("wakhan", 37.05, 74.6, 900, wiki(same("Afghanistan–China_border"))),
    at("nepal", 28.2, 84.1, 1500, wiki(same("Nepal_Standard_Time"))),
    at("espana", 41.2, -7, 2300, [
      same("Instituto Geográfico Nacional"),
      "https://astronomia.ign.es/rknowsys-theme/images/webAstro/paginas/documentos/Anuario/lahoraoficialenespana.pdf",
    ]),
    at(
      "kiribati",
      -4,
      -168,
      7600,
      [same("timeanddate"), "https://www.timeanddate.com/time/zone/kiribati"],
      [same("Universiteit Utrecht"), "https://webspace.science.uu.nl/~gent0113/idl/idl_recent.htm"],
    ),
  ],
  mares: [
    at("francia", -17, -150, 7800, [same("SHOM"), "https://maritimelimits.gouv.fr/context"]),
    at("mar-de-china", 13, 114, 3700, [
      t("Corte Permanente de Arbitraje", "Permanent Court of Arbitration"),
      "https://cil.nus.edu.sg/wp-content/uploads/2016/12/Eleventh-Press-Release-12072016-English.pdf",
    ]),
    at("atolones", 0.5, -174, 7600, wiki(same("Geography_of_Kiribati"))),
    at("malvinas", -53.5, -47, 5200, wiki(same("United_Nations_General_Assembly_Resolution_2065_(XX)"))),
    at("alta-mar", -35, -110, 12000, [
      same("Oceana"),
      "https://oceana.org/press-releases/high-seas-treaty-enters-into-force/",
    ]),
  ],
}

/** Who made the data of each map, and under which terms. */
export const origins: Record<Theme, [name: string, url: string][]> = {
  placas: [[same("Bird 2003, PB2002 · ODC-BY"), "https://github.com/fraxen/tectonicplates"]],
  vida: [[same("RESOLVE Ecoregions 2017 · CC BY 4.0"), "https://ecoregions.appspot.com/"]],
  climas: [[same("Beck et al. 2023 · CC BY 4.0"), "https://doi.org/10.1038/s41597-023-02549-6"]],
  cuencas: [[same("HydroBASINS, HydroSHEDS v1 · © WWF"), "https://www.hydrosheds.org/products/hydrobasins"]],
  lenguas: [
    [
      same("Asher & Moseley 2007, Glottography · CC BY 4.0"),
      "https://github.com/Glottography/asher2007world",
    ],
  ],
  horas: [
    [
      same("Timezone Boundary Builder · ODbL, © OpenStreetMap"),
      "https://github.com/evansiroky/timezone-boundary-builder",
    ],
  ],
  mares: [[same("Marine Regions, VLIZ 2024 · CC BY"), "https://doi.org/10.14284/698"]],
}
