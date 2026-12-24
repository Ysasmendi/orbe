/** Dated wars, treaties and collapses that explain a change between maps.
 *
 * year | date | kind | title | text | lat, lon | names on the maps | source
 * Several names are separated by semicolons. A tilde before the date marks
 * a conventional or debated one. */
const rows = `
-480|septiembre de 480 a. C.|war|Salamina frena a Persia|La flota de Atenas y sus aliados vence a la persa en un estrecho. El Egeo y las ciudades griegas quedan fuera del Imperio aqueménida.|37.95, 23.55|Polis griegas; Imperio persa aqueménida|Battle_of_Salamis
-404|404 a. C.|fall|Atenas se rinde ante Esparta|Atenas pierde su flota, sus murallas y su imperio marítimo. Termina la guerra del Peloponeso y Esparta queda como la ciudad más fuerte de Grecia.|37.97, 23.73|Polis griegas|Peloponnesian_War
-338|338 a. C.|war|Queronea|Filipo II de Macedonia derrota a Atenas y Tebas. Su hijo Alejandro manda una parte del ejército. Las polis pasan a depender del reino del norte.|38.5, 22.84|Polis griegas; Imperio de Alejandro Magno|Battle_of_Chaeronea_(338_BC)
-331|1 de octubre de 331 a. C.|fall|Gaugamela|Alejandro vence a Darío III en el norte de Mesopotamia. El Imperio aqueménida, que había unido desde el Egeo hasta el Indo, se deshace en pocos años.|36.56, 43.44|Imperio de Alejandro Magno; Imperio persa aqueménida|Battle_of_Gaugamela
-321|~hacia 321 a. C.|union|Chandragupta funda el Imperio maurya|Desde el valle del Ganges, una nueva dinastía ocupa el trono de Magadha y une gran parte del norte de la India. La fecha exacta se discute.|25.61, 85.14|Imperio maurya; Magadha|Maurya_Empire
-301|301 a. C.|war|Ipso reparte la herencia de Alejandro|Seleuco y Lisímaco vencen a Antígono, que quería conservar todo el imperio. Desde entonces hay varios reinos y ninguno vuelve a unirlos.|38.75, 30.55|Reino seléucida; Reino de Lisímaco; Reino de Casandro; Reino ptolemaico; Antiguos dominios de Antígono|Battle_of_Ipsus
-241|241 a. C.|treaty|Cartago entrega Sicilia|Una derrota naval junto a las islas Egadas cierra la primera guerra púnica. Sicilia será la primera provincia de Roma fuera de la península itálica.|37.98, 12.2|República romana; Cartago; Dominios de Cartago|Treaty_of_Lutatius
-221|221 a. C.|union|Qin une China|El rey de Qin conquista el último de los estados rivales y se proclama primer emperador. La dinastía dura unos quince años, pero la idea de una China unida permanece.|34.33, 108.71|Qin; Estados del período Zhou; Imperio han|Qin_dynasty
-202|202 a. C.|war|Zama|Escipión derrota a Aníbal cerca de Cartago. La ciudad conserva parte de su territorio africano y pierde Hispania y casi toda su flota.|36.1, 9.2|República romana; Cartago; Dominios de Cartago|Battle_of_Zama
-185|~hacia 185 a. C.|fall|Se acaba la dinastía maurya|Un general mata al último emperador durante una revista de tropas, según las crónicas indias. El imperio ya había perdido muchas regiones.|25.61, 85.14|Imperio maurya; Antiguos territorios mauryas|Shunga_Empire
-146|146 a. C.|fall|Roma destruye Cartago|Tras tres años de asedio, los romanos arrasan la ciudad y crean la provincia de África. El mismo año saquean Corinto y dominan Grecia.|36.85, 10.32|República romana; Cartago|Third_Punic_War
-141|141 a. C.|war|Los partos entran en Mesopotamia|Mitrídates I toma Seleucia del Tigris. Los reyes seléucidas pierden el centro de su antiguo reino y se quedan casi reducidos a Siria.|33.09, 44.52|Reino seléucida; Partia; Imperio parto|Mithridates_I_of_Parthia
-63|63 a. C.|war|Pompeyo reorganiza Oriente|El general romano convierte Siria en provincia, toma Jerusalén y deja reinos aliados alrededor. Desaparece lo que quedaba del reino seléucida.|31.78, 35.23|República romana; Imperio romano; Reino seléucida; Judea|Siege_of_Jerusalem_(63_BC)
-52|52 a. C.|war|Alesia|Vercingétorix se rinde ante Julio César. La Galia queda bajo dominio romano hasta el Rin.|47.54, 4.5|República romana; Imperio romano; Celtas|Battle_of_Alesia
-30|30 a. C.|fall|Egipto pasa a Roma|Tras la muerte de Cleopatra, Octavio incorpora el país. Se acaba el último gran reino nacido del imperio de Alejandro.|31.2, 29.9|Imperio romano; Reino ptolemaico|Roman_Egypt
9|9 d. C.|war|El bosque de Teutoburgo|Una alianza germana dirigida por Arminio destruye tres legiones. Roma renuncia a organizar una provincia entre el Rin y el Elba.|52.41, 8.13|Imperio romano|Battle_of_the_Teutoburg_Forest
43|43 d. C.|war|Roma desembarca en Britania|Claudio envía un ejército a la isla. La conquista del sur y del centro llevará décadas. El extremo norte no quedará nunca bajo control estable.|51.28, 1.33|Imperio romano|Roman_conquest_of_Britain
106|106 d. C.|war|Trajano conquista Dacia|El reino de Decébalo se convierte en provincia, con sus minas de oro. Es una de las pocas tierras que Roma ocupa al norte del Danubio.|45.62, 23.31|Imperio romano; Dacia|Dacian_Wars
220|220 d. C.|fall|Cae la dinastía Han|El último emperador abdica. China se divide en tres reinos y no volverá a unirse hasta el año 280, por poco tiempo.|34.03, 113.85|China de los Han; Jin|End_of_the_Han_dynasty
224|224 d. C.|fall|Los sasánidas sustituyen a los partos|Ardashir I derrota al último gran rey parto en Hormozdgan, un lugar que nadie ha localizado con seguridad. La nueva dinastía persa será la gran rival de Roma durante cuatro siglos.|31.3, 49.6|Imperio parto; Persia sasánida; Persia|Battle_of_Hormozdgan
271|~entre 271 y 275 d. C.|fall|Roma abandona Dacia|Aureliano retira las tropas al sur del Danubio. Muchos habitantes se quedan. El río vuelve a ser la frontera.|44.77, 22.6|Imperio romano; Dacia|Aurelian
320|~hacia 320 d. C.|union|Los Gupta crecen desde el Ganges|Chandragupta I amplía su reino mediante alianzas y conquistas. Sus sucesores dominarán gran parte del norte de la India.|25.61, 85.14|Imperio gupta; Norte de la India|Gupta_Empire
378|9 de agosto de 378|war|Adrianópolis|Los godos, que habían cruzado el Danubio como refugiados, derrotan al ejército romano y matan al emperador Valente. Se quedan dentro del imperio.|41.68, 26.56|Imperio romano de Oriente; Visigodos; Ostrogodos|Battle_of_Adrianople
395|17 de enero de 395|fall|Dos emperadores para Roma|Muere Teodosio y sus hijos gobiernan cada uno una mitad. Nadie firmó una separación definitiva, pero las dos cortes ya no volverán a tener un solo emperador.|45.46, 9.19|Imperio romano de Occidente; Imperio romano de Oriente|Theodosius_I
439|439|war|Los vándalos toman Cartago|Genserico ocupa la ciudad por sorpresa. Roma pierde el trigo de África y aparece una potencia naval en medio del Mediterráneo.|36.85, 10.32|Vándalos; Imperio romano de Occidente|Vandal_Kingdom
476|476|fall|El último emperador de Occidente|Odoacro destituye al joven Rómulo Augústulo y no nombra otro. En la práctica, muchas provincias ya tenían reyes propios.|44.42, 12.2|Imperio romano de Occidente; Ostrogodos; Visigodos; Francos|Fall_of_the_Western_Roman_Empire
534|534|war|Constantinopla recupera África|El general Belisario acaba con el reino vándalo. Justiniano intentará después recobrar Italia y el sur de Hispania, con guerras muy largas.|36.85, 10.32|Imperio romano de Oriente; Vándalos|Vandalic_War
552|552|union|Los göktürks dominan la estepa|Bumin derrota a los ruanruan y se proclama kan. Su federación se extiende pronto desde Mongolia hasta Asia central.|47.2, 102.8|Göktürks; Ruanruan|First_Turkic_Khaganate
568|568|war|Los lombardos entran en Italia|Alboino cruza los Alpes orientales. Constantinopla conserva Rávena, Roma y otras zonas, y la península queda partida durante trece siglos.|46.09, 13.43|Principados lombardos; Ostrogodos; Imperio romano de Oriente|Kingdom_of_the_Lombards
589|589|union|Los Sui reunifican China|Cae Jiankang, la capital del sur. Es el final de casi tres siglos de división entre el norte y el sur.|32.06, 118.8|Imperio Sui; Dinastías del sur de China|Sui_dynasty
636|agosto de 636|war|Yarmuk|Los ejércitos del califato derrotan a los bizantinos al este del lago Tiberíades. En pocos años caen Siria, Palestina y Egipto.|32.81, 35.95|Califato omeya; Imperio romano de Oriente|Battle_of_the_Yarmuk
651|651|fall|Muere el último rey sasánida|Yazdgerd III es asesinado cerca de Merv mientras huye. Persia pasa al califato, aunque algunas regiones resisten durante décadas.|37.66, 62.19|Imperio sasánida; Califato omeya; Antiguo núcleo de la Persia sasánida|Muslim_conquest_of_Persia
711|711|war|Un ejército cruza el Estrecho|Táriq desembarca junto a Gibraltar y derrota al rey Rodrigo. El reino visigodo se hunde y casi toda la península ibérica pasa a los omeyas.|36.14, -5.35|Reino visigodo; Califato omeya; Emirato de Córdoba|Muslim_conquest_of_the_Iberian_Peninsula
750|750|fall|Los abasíes derrocan a los omeyas|Una revuelta nacida en Jorasán vence junto al río Gran Zab. La capital pasará de Damasco a Irak, donde se fundará Bagdad.|36.27, 43.65|Califato omeya; Califato abasí|Abbasid_Revolution
751|julio de 751|war|Talas|Tropas abasíes y sus aliados tibetanos frenan a las de la dinastía Tang en Asia central. Una guerra civil hará después que China abandone la región.|42.52, 72.23|Califato abasí; Imperio Tang|Battle_of_Talas
802|~802|union|Nace el Imperio jemer|Según una inscripción posterior, Jayavarman II se consagra rey universal en las colinas de Kulen. Sus herederos levantarán Angkor.|13.57, 104.11|Imperio jemer; Chen-La|Khmer_Empire
843|agosto de 843|treaty|Verdún parte el imperio de Carlomagno|Tres nietos se reparten la herencia. Del oeste saldrá Francia y del este, Alemania. La franja del centro se seguirá dividiendo.|49.16, 5.38|Imperio carolingio; Francia Occidental; Francia Oriental; Territorios de la herencia carolingia|Treaty_of_Verdun
907|907|fall|Se derrumba la dinastía Tang|Un antiguo rebelde destrona al último emperador. Empiezan décadas con cinco dinastías seguidas en el norte y varios reinos en el sur.|34.76, 113.65|Imperio Tang; Imperio Song; Liao|Tang_dynasty
929|16 de enero de 929|union|Córdoba se proclama califato|Abderramán III deja de ser emir y toma el título de califa. Reclama la misma autoridad que Bagdad y que los fatimíes de África.|37.88, -4.77|Emirato de Córdoba; Califato de Córdoba|Abd_al-Rahman_III
962|2 de febrero de 962|union|Otón I, emperador|El papa corona en Roma al rey de los germanos. De esa unión entre Alemania e Italia nace lo que más tarde se llamará Sacro Imperio.|41.9, 12.45|Sacro Imperio Romano Germánico; Francia Oriental|Holy_Roman_Empire
969|969|war|Los fatimíes conquistan Egipto|Llegan desde el actual Túnez y fundan El Cairo junto a la antigua capital. Su califato competirá con el de Bagdad.|30.05, 31.26|Califato fatimí; Califato abasí|Fatimid_conquest_of_Egypt
1031|1031|fall|El califato de Córdoba se rompe|Tras veinte años de guerra civil, los notables de la ciudad lo dan por abolido. Al-Ándalus se reparte en reinos de taifas.|37.88, -4.77|Califato de Córdoba; Castilla; León; Almorávides|Fitna_of_al-Andalus
1066|14 de octubre de 1066|war|Hastings|Guillermo de Normandía vence al rey Haroldo. La corona inglesa pasa a una nobleza venida del continente.|50.91, 0.49|Inglaterra|Battle_of_Hastings
1071|26 de agosto de 1071|war|Manzikert|Los selyúcidas capturan al emperador bizantino. En los años siguientes, grupos turcos se instalan en el interior de Anatolia.|39.15, 42.54|Imperio bizantino; Imperio selyúcida|Battle_of_Manzikert
1099|15 de julio de 1099|war|La primera cruzada toma Jerusalén|Los asaltantes matan a gran parte de la población. Se crean varios estados latinos en la costa de Siria y Palestina.|31.78, 35.23|Califato fatimí|Siege_of_Jerusalem_(1099)
1127|1127|fall|Los Song pierden el norte de China|Los yurchen de la dinastía Jin se llevan prisionera a la corte de Kaifeng. Un príncipe huye al sur y reconstruye allí el gobierno. El mapa siguiente no refleja bien esta pérdida.|34.79, 114.35|Imperio Song; Liao|Jingkang_incident
1143|5 de octubre de 1143|treaty|Zamora y el reino de Portugal|Alfonso VII de León acepta que su primo Alfonso Enríquez use el título de rey. El papa lo reconocerá en 1179.|41.5, -5.75|Portugal; Castilla; León|Treaty_of_Zamora
1187|1187|war|Saladino recupera Jerusalén|Vence a los cruzados en Hattin y la ciudad se rinde en octubre. Ya había puesto fin al califato fatimí en 1171.|32.8, 35.44|Califato fatimí; Sultanato mameluco|Battle_of_Hattin
1204|abril de 1204|fall|Los cruzados saquean Constantinopla|La cuarta cruzada ataca una capital cristiana. El Imperio bizantino se fragmenta y no recupera la ciudad hasta 1261.|41.01, 28.98|Imperio bizantino; Venecia; Trebisonda|Sack_of_Constantinople
1206|1206|union|Gengis Kan reúne a los mongoles|Una gran asamblea lo reconoce como jefe de todos los pueblos de la estepa oriental. Comienza una expansión sin precedentes.|48.8, 110.2|Imperio mongol; Gran Kanato|Mongol_Empire
1212|16 de julio de 1212|war|Las Navas de Tolosa|Castilla, Aragón y Navarra derrotan a los almohades. En cuarenta años, casi todo el valle del Guadalquivir cambia de manos.|38.29, -3.58|Califato almohade; Castilla; Aragón; Navarra; Granada|Battle_of_Las_Navas_de_Tolosa
1235|~hacia 1235|union|Sundiata funda Malí|La tradición oral cuenta su victoria en Kirina. El nuevo imperio controlará el oro y las ciudades del Níger.|12.65, -8.0|Malí; Imperio de Ghana|Battle_of_Kirina
1258|febrero de 1258|fall|Los mongoles arrasan Bagdad|Hulagu ejecuta al último califa de la ciudad. Persia y Mesopotamia forman el Ilkanato.|33.34, 44.39|Califato abasí; Ilkanato|Siege_of_Baghdad
1279|19 de marzo de 1279|fall|El final de los Song|La flota china es derrotada en Yamen. Kublai gobierna toda China como primer emperador de la dinastía Yuan.|22.2, 113.1|Imperio Song; Gran Kanato|Battle_of_Yamen
1291|mayo de 1291|fall|Cae Acre|Los mamelucos toman la última gran ciudad cruzada. Los estados latinos de Tierra Santa desaparecen tras casi dos siglos.|32.93, 35.08|Sultanato mameluco|Siege_of_Acre_(1291)
1368|1368|fall|La dinastía Ming expulsa a los Yuan|Zhu Yuanzhang, de familia campesina, se proclama emperador en Nankín. La corte mongola se retira a la estepa. El mapa de 1400 todavía conserva el Gran Kanato.|32.06, 118.8|Gran Kanato; China de los Ming|Ming_dynasty
1370|1370|union|Timur se instala en Samarcanda|El conquistador, llamado Tamerlán en Europa, reúne un imperio desde Anatolia hasta la India. Tras su muerte en 1405 se irá encogiendo.|39.65, 66.96|Imperio timúrida; Kanato de Chagatai; Ilkanato|Timurid_Empire
1386|1386|union|Polonia y Lituania comparten rey|El gran duque Jogaila se bautiza y se casa con Eduvigis de Polonia. Los dos estados conservan sus leyes y forman un territorio inmenso.|50.05, 19.94|Polonia y Lituania; Polonia; Lituania|Union_of_Krewo
1397|1397|union|La Unión de Kalmar|Dinamarca, Noruega y Suecia aceptan un mismo monarca. Suecia la abandonará definitivamente en 1523.|56.66, 16.36|Unión de Kalmar; Dinamarca; Noruega; Suecia|Kalmar_Union
1438|~hacia 1438|union|Cuzco empieza a crecer|Las crónicas atribuyen a Pachacútec la victoria sobre los chancas y las primeras grandes conquistas. En menos de un siglo, los incas unirán los Andes.|-13.52, -71.97|Tahuantinsuyo · Imperio inca; Estados y señoríos andinos|Pachacuti
1453|29 de mayo de 1453|fall|Los otomanos toman Constantinopla|Mehmed II entra en la ciudad después de 53 días de asedio. Acaba el Imperio bizantino, heredero directo de Roma.|41.01, 28.98|Imperio otomano; Imperio bizantino|Fall_of_Constantinople
1479|1479|union|Castilla y Aragón, un matrimonio|Fernando hereda Aragón y ya reinaba en Castilla junto a Isabel. Cada corona mantiene sus leyes, sus cortes y sus monedas.|41.65, -0.89|Corona de Castilla; Corona de Aragón; España|Catholic_Monarchs
1480|1480|fall|El gran encuentro del río Ugra|El ejército de la Horda y el de Iván III se observan durante semanas y se retiran. Moscú deja de pagar tributo a los kanes.|54.6, 36.1|Gran Principado de Moscú; Horda de Oro|Great_Stand_on_the_Ugra_River
1492|2 de enero de 1492|fall|Granada se rinde|Boabdil entrega la Alhambra. Desaparece el último reino musulmán de la península ibérica.|37.18, -3.59|Granada; Corona de Castilla|Granada_War
1494|7 de junio de 1494|treaty|Tordesillas divide el océano|Castilla y Portugal trazan una línea de polo a polo en el Atlántico. Nadie consulta a los pueblos que viven al otro lado.|41.5, -5.0|Corona de Castilla; Portugal; Brasil portugués|Treaty_of_Tordesillas
1501|1501|union|Ismaíl funda la Persia safávida|Se proclama sah en Tabriz siendo todavía un adolescente. Reúne Irán y convierte el chiismo en religión oficial.|38.08, 46.29|Imperio safávida; Confederación turcomana de la Oveja Blanca; Emiratos timúridas|Safavid_Iran
1517|enero de 1517|fall|El Cairo pasa a los otomanos|Selim I vence a los mamelucos junto a la ciudad. Siria, Egipto y los lugares santos de Arabia entran en su imperio.|30.05, 31.26|Imperio otomano; Sultanato mameluco|Ottoman–Mamluk_War_(1516–1517)
1521|13 de agosto de 1521|fall|Cae Tenochtitlan|Cortés y miles de aliados indígenas, sobre todo tlaxcaltecas, toman la capital mexica tras un largo asedio. La viruela ya había matado a buena parte de la población.|19.43, -99.13|Mexicas · Triple Alianza; Nueva España; España|Fall_of_Tenochtitlan
1526|21 de abril de 1526|war|Panipat abre la India a los mogoles|Babur, llegado desde Kabul, derrota al sultán de Delhi. Sus nietos gobernarán casi todo el subcontinente.|29.39, 76.97|Imperio mogol; Sultanato de Delhi|First_Battle_of_Panipat
1526|29 de agosto de 1526|fall|Mohács parte Hungría|El rey Luis II muere mientras huye de los otomanos. El reino acaba dividido entre el sultán, los Habsburgo y Transilvania.|45.94, 18.65|Imperio otomano; Reino de Hungría; Hungría; Monarquía de los Habsburgo de Austria|Battle_of_Mohács
1532|16 de noviembre de 1532|fall|Cajamarca|Pizarro captura a Atahualpa durante una entrevista. El Tahuantinsuyo salía de una guerra civil y de una epidemia. La resistencia inca durará hasta 1572.|-7.16, -78.51|Tahuantinsuyo · Imperio inca; Virreinato del Perú; España|Battle_of_Cajamarca
1552|octubre de 1552|war|Iván el Terrible conquista Kazán|Moscú cruza el Volga y suma millones de súbditos musulmanes. Se abre el camino hacia Siberia.|55.8, 49.11|Zarato de Moscovia; Kanato de Kazán|Siege_of_Kazan
1569|1 de julio de 1569|treaty|La Unión de Lublin|Polonia y Lituania pasan de compartir rey a formar una sola mancomunidad con un parlamento común.|51.25, 22.57|Mancomunidad de Polonia y Lituania; Polonia y Lituania|Union_of_Lublin
1580|1580|union|Felipe II hereda Portugal|Un ejército respalda su derecho al trono vacante. Las dos coronas ibéricas y sus dominios de ultramar comparten rey durante sesenta años.|38.71, -9.14|Portugal; España; Brasil portugués|Iberian_Union
1591|1591|fall|Tondibi hunde el Imperio songhai|Un ejército marroquí con armas de fuego cruza el Sáhara y vence junto al Níger. Los mapas siguientes aún conservan el nombre de Songhai, con otro tamaño.|16.5, -0.2|Songhai|Battle_of_Tondibi
1639|17 de mayo de 1639|treaty|Zuhab, entre otomanos y persas|El tratado deja Mesopotamia a los otomanos y reparte el Cáucaso. La frontera actual entre Irán e Irak conserva parte de esa línea.|34.5, 45.6|Imperio otomano; Imperio safávida|Treaty_of_Zuhab
1640|1 de diciembre de 1640|independence|Portugal recupera su propio rey|Unos nobles se levantan en Lisboa y proclaman al duque de Braganza. España no lo reconocerá hasta 1668.|38.71, -9.14|Portugal; España|Portuguese_Restoration_War
1644|1644|fall|Los manchúes entran en Pekín|Una rebelión campesina había derrocado al último emperador Ming. La dinastía Qing, venida del noreste, tarda décadas en dominar el sur.|39.92, 116.39|China de los Ming; Imperio Qing; Señoríos tras la caída de los Ming|Transition_from_Ming_to_Qing
1648|octubre de 1648|treaty|La paz de Westfalia|Acaban la guerra de los Treinta Años y la de los Ochenta. Las Provincias Unidas y la Confederación Suiza quedan fuera del Sacro Imperio.|51.96, 7.63|Sacro Imperio Romano Germánico; Provincias Unidas; Confederación Suiza; España|Peace_of_Westphalia
1659|7 de noviembre de 1659|treaty|La paz de los Pirineos|España cede a Francia el Rosellón y parte de la Cerdaña. Llívia se queda como una isla española dentro de Francia.|43.34, -1.76|España; Francia|Treaty_of_the_Pyrenees
1683|12 de septiembre de 1683|war|Viena resiste a los otomanos|Un ejército de socorro rompe el asedio. Empieza una guerra en la que el sultán perderá casi toda Hungría.|48.21, 16.37|Imperio otomano; Monarquía de los Habsburgo de Austria; Mancomunidad de Polonia y Lituania|Battle_of_Vienna
1689|agosto de 1689|treaty|Nérchinsk, entre Rusia y China|Los dos imperios fijan su primera frontera, con jesuitas como intérpretes y el latín como lengua común.|51.98, 116.58|Zarato de Moscovia; Imperio Qing|Treaty_of_Nerchinsk
1699|26 de enero de 1699|treaty|Karlowitz|Los otomanos ceden Hungría y Transilvania a los Habsburgo. Es su primera gran retirada en Europa.|45.2, 19.93|Imperio otomano; Monarquía de los Habsburgo de Austria|Treaty_of_Karlowitz
1707|1 de mayo de 1707|union|Inglaterra y Escocia se unen|Los dos parlamentos aprueban crear el Reino de Gran Bretaña. Compartían rey desde 1603.|51.5, -0.12|Gran Bretaña; Inglaterra e Irlanda; Escocia|Acts_of_Union_1707
1713|abril de 1713|treaty|Utrecht reparte la herencia española|Felipe V conserva España y América. Pierde los Países Bajos, Milán y Nápoles, y Gran Bretaña se queda con Gibraltar y Menorca.|52.09, 5.12|España; Países Bajos austríacos; Gran Bretaña; Francia|Peace_of_Utrecht
1721|10 de septiembre de 1721|treaty|Nystad convierte a Rusia en potencia báltica|Suecia entrega Estonia, Livonia y la tierra donde Pedro el Grande ya construía San Petersburgo.|60.8, 21.41|Suecia; Imperio ruso; Zarato de Moscovia|Treaty_of_Nystad
1739|1739|war|Nader Sah saquea Delhi|El soberano de Persia vence al emperador mogol en Karnal, saquea la capital y se lleva su trono. El Imperio mogol ya estaba perdiendo provincias.|28.66, 77.24|Imperio mogol; Persia; Confederación maratha|Battle_of_Karnal
1757|23 de junio de 1757|war|Plassey|La Compañía de las Indias Orientales derrota al nabab de Bengala con ayuda de traidores de su bando. Una empresa empieza a gobernar.|23.8, 88.25|Bengala · Compañía de las Indias Orientales; Imperio mogol|Battle_of_Plassey
1763|10 de febrero de 1763|treaty|Francia pierde Norteamérica|El tratado de París entrega a Gran Bretaña Canadá y las tierras al este del Misisipi. España cede Florida y recibe Luisiana.|48.86, 2.35|Quebec; Luisiana; Gran Bretaña; Francia; Florida española|Treaty_of_Paris_(1763)
1772|1772|treaty|Primer reparto de Polonia|Rusia, Prusia y Austria toman a la vez casi un tercio del país. Lo repetirán en 1793 y 1795.|52.23, 21.01|Polonia; Mancomunidad de Polonia y Lituania; Imperio ruso; Prusia|First_Partition_of_Poland
1783|3 de septiembre de 1783|independence|Gran Bretaña reconoce a Estados Unidos|El tratado de París lleva la frontera del nuevo país hasta el Misisipi. Las naciones indígenas que viven allí no están representadas.|48.86, 2.35|Estados Unidos; Colonias británicas en América; Gran Bretaña|Treaty_of_Paris_(1783)
1795|24 de octubre de 1795|fall|Polonia desaparece del mapa|El tercer reparto no deja nada. No volverá a haber un estado polaco soberano hasta 1918.|52.23, 21.01|Polonia; Imperio ruso; Prusia; Monarquía de los Habsburgo de Austria|Third_Partition_of_Poland
1803|30 de abril de 1803|treaty|La compra de Luisiana|Napoleón vende a Estados Unidos los derechos franceses sobre las tierras al oeste del Misisipi. El país casi duplica su superficie en el papel.|29.95, -90.07|Estados Unidos; Luisiana|Louisiana_Purchase
1804|1 de enero de 1804|independence|Haití|Las personas esclavizadas derrotan a las tropas francesas y fundan un estado. Es la segunda independencia de América.|19.45, -72.69|Haití; Saint-Domingue|Haitian_Declaration_of_Independence
1806|6 de agosto de 1806|fall|Se disuelve el Sacro Imperio|Francisco II renuncia a la corona tras las victorias de Napoleón. Cientos de pequeños territorios alemanes ya se habían fusionado.|48.21, 16.37|Sacro Imperio Romano Germánico; Imperio austríaco|Dissolution_of_the_Holy_Roman_Empire
1815|9 de junio de 1815|treaty|El Congreso de Viena|Los vencedores de Napoleón redibujan Europa. Alemania queda en 39 estados y Suecia recibe Noruega.|48.21, 16.37|Imperio austríaco; Prusia; Imperio ruso; Suecia y Noruega; Francia|Congress_of_Vienna
1821|27 de septiembre de 1821|independence|México se independiza|El Ejército Trigarante entra en la capital después de once años de guerra. El nuevo país llega hasta California.|19.43, -99.13|México; Virreinato de Nueva España; España|Mexican_War_of_Independence
1822|7 de septiembre de 1822|independence|Brasil se separa de Portugal|El príncipe Pedro, hijo del rey portugués, proclama la independencia junto al arroyo Ipiranga. El territorio no se fragmenta.|-23.59, -46.61|Imperio del Brasil; Brasil portugués; Portugal|Independence_of_Brazil
1824|9 de diciembre de 1824|independence|Ayacucho|El ejército de Sucre vence al último virrey del Perú. España pierde el continente americano y conserva Cuba y Puerto Rico.|-13.04, -74.13|Perú; Virreinato del Perú; España; Bolivia; Colombia|Battle_of_Ayacucho
1830|3 de febrero de 1830|independence|Grecia, reconocida como estado|El protocolo de Londres acepta su independencia después de nueve años de guerra contra los otomanos.|51.5, -0.12|Grecia; Imperio otomano|London_Protocol_(1830)
1848|2 de febrero de 1848|treaty|México pierde medio país|El tratado de Guadalupe Hidalgo entrega a Estados Unidos California, Nuevo México y lo que hay entre ambos.|19.48, -99.12|México; Estados Unidos|Treaty_of_Guadalupe_Hidalgo
1858|1858|union|La Corona británica gobierna la India|Tras aplastar la gran rebelión de 1857, Londres disuelve el gobierno de la Compañía. Muchos príncipes conservan sus estados bajo tutela.|28.66, 77.24|Raj británico; Compañía Británica de las Indias Orientales|Government_of_India_Act_1858
1861|17 de marzo de 1861|union|El Reino de Italia|Víctor Manuel II toma el nuevo título en Turín. Faltan Venecia, que llegará en 1866, y Roma, en 1870.|45.07, 7.69|Italia; Reino de Cerdeña; Reino de las Dos Sicilias; Estados Pontificios|Unification_of_Italy
1867|30 de marzo de 1867|treaty|Rusia vende Alaska|Estados Unidos paga 7,2 millones de dólares. Los pueblos que habitan el territorio no intervienen en el acuerdo.|57.05, -135.33|Alaska; Estados Unidos; Imperio ruso|Alaska_Purchase
1871|18 de enero de 1871|union|El Imperio alemán|Los príncipes alemanes proclaman emperador al rey de Prusia en Versalles, durante la guerra contra Francia.|48.8, 2.12|Imperio alemán; Confederación Alemana del Norte; Baviera; Francia|Proclamation_of_the_German_Empire
1878|13 de julio de 1878|treaty|El Congreso de Berlín|Serbia, Rumanía y Montenegro son reconocidos como independientes. Bulgaria gana autonomía y Austria-Hungría ocupa Bosnia.|52.51, 13.38|Imperio otomano; Serbia; Rumanía; Montenegro; Bulgaria; Austria-Hungría|Treaty_of_Berlin_(1878)
1885|26 de febrero de 1885|treaty|Las potencias reparten África|La Conferencia de Berlín fija reglas para reclamar tierras. No hay ningún representante africano. En treinta años, casi todo el continente es colonia.|52.51, 13.38|Estado Libre del Congo; África Occidental Francesa; África Oriental Alemana; Camerún alemán|Berlin_Conference
1895|17 de abril de 1895|treaty|Japón obtiene Taiwán|El tratado de Shimonoseki cierra la guerra con China. Corea sale de la órbita de Pekín y entra poco a poco en la de Tokio.|33.96, 130.94|Taiwán; Japón; Imperio Qing; China; Corea|Treaty_of_Shimonoseki
1896|1 de marzo de 1896|war|Adua|Etiopía derrota al ejército italiano y conserva su independencia cuando casi toda África la ha perdido.|14.17, 38.9|Etiopía; Italia; Eritrea|Battle_of_Adwa
1898|10 de diciembre de 1898|treaty|España pierde sus últimas islas|El tratado de París entrega Puerto Rico, Guam y Filipinas a Estados Unidos. Cuba queda bajo ocupación militar hasta 1902.|48.86, 2.35|España; Cuba; Puerto Rico; Filipinas; Estados Unidos|Treaty_of_Paris_(1898)
1905|1905|independence|Noruega y Suecia se separan|Un referéndum aprueba la separación con 368.208 votos frente a 184. No hay guerra.|59.91, 10.75|Noruega; Suecia; Suecia y Noruega|Dissolution_of_the_union_between_Norway_and_Sweden
1910|agosto de 1910|war|Japón se anexiona Corea|Un tratado impuesto acaba con el Imperio coreano. El dominio durará hasta 1945.|37.57, 126.98|Corea; Japón|Japan–Korea_Treaty_of_1910
1912|12 de febrero de 1912|fall|Abdica el último emperador de China|Puyi tiene seis años. Una república sustituye a más de dos mil años de imperio. Mongolia y el Tíbet se declaran independientes, con poco reconocimiento.|39.92, 116.39|China; Tíbet; Mongolia|1911_Revolution
1913|1912 y 1913|war|Las guerras de los Balcanes|Serbia, Grecia, Bulgaria y Montenegro expulsan a los otomanos de casi toda Europa y luego pelean por el reparto. Nace Albania.|41.33, 19.82|Imperio otomano; Albania; Serbia; Grecia; Bulgaria; Montenegro|Balkan_Wars
1914|28 de julio de 1914|war|Empieza la Gran Guerra|Un mes después del atentado de Sarajevo, Austria-Hungría ataca Serbia. Las alianzas arrastran a media Europa. Cuatro imperios no sobrevivirán.|43.86, 18.43|Austria-Hungría; Serbia; Imperio ruso; Imperio alemán; Imperio otomano|World_War_I
1918|3 de marzo de 1918|treaty|Brest-Litovsk|La Rusia soviética abandona la guerra y renuncia a Finlandia, los países bálticos, Polonia y Ucrania. Alemania pierde meses después lo ganado.|52.08, 23.66|Rusia soviética; Imperio ruso; Finlandia; Polonia; Estonia; Letonia; Lituania|Treaty_of_Brest-Litovsk
1918|noviembre de 1918|fall|Austria-Hungría se deshace|Checos, eslovacos, eslavos del sur, polacos y húngaros crean o amplían sus estados en pocas semanas.|48.21, 16.37|Austria-Hungría; Austria; Hungría; Checoslovaquia; Polonia|Dissolution_of_Austria-Hungary
1919|28 de junio de 1919|treaty|Versalles|Alemania devuelve Alsacia y Lorena, cede tierras a Polonia y pierde todas sus colonias.|48.8, 2.12|Imperio alemán; Alemania; Francia; Polonia; Camerún; Tanganica|Treaty_of_Versailles
1920|4 de junio de 1920|treaty|Trianón|Hungría pierde algo más de dos tercios de su antiguo reino. Millones de húngaros quedan en países vecinos.|48.81, 2.11|Hungría; Rumanía; Checoslovaquia; Yugoslavia|Treaty_of_Trianon
1921|18 de marzo de 1921|treaty|Riga traza la frontera oriental de Polonia|Polonia y los soviéticos se reparten Bielorrusia y Ucrania. La línea durará hasta 1939.|56.95, 24.11|Polonia; Rusia soviética; Unión Soviética|Peace_of_Riga
1922|30 de diciembre de 1922|union|Nace la Unión Soviética|Rusia, Ucrania, Bielorrusia y Transcaucasia firman un tratado. Sobre el papel, cualquier república puede marcharse.|55.75, 37.62|Unión Soviética; Rusia soviética|Treaty_on_the_Creation_of_the_Union_of_Soviet_Socialist_Republics
1922|6 de diciembre de 1922|independence|El Estado Libre Irlandés|La mayor parte de la isla se convierte en dominio autónomo tras una guerra contra Londres. El norte permanece en el Reino Unido.|53.35, -6.26|Irlanda; Reino Unido|Irish_Free_State
1923|24 de julio de 1923|treaty|Lausana reconoce a Turquía|Anula el reparto que los vencedores habían previsto en Sèvres. Siria, Irak y Palestina quedan bajo mandato francés o británico.|46.52, 6.63|Turquía; Imperio otomano; Siria; Irak; Palestina|Treaty_of_Lausanne
1932|1 de marzo de 1932|war|Manchukuo|Japón, que había ocupado Manchuria, crea allí un estado bajo su control. China y la mayoría de los países no lo reconocen.|43.88, 125.32|China; Japón|Manchukuo
1936|mayo de 1936|war|Italia ocupa Etiopía|Las tropas italianas entran en Adís Abeba después de emplear gas tóxico. El emperador volverá en 1941.|9.03, 38.74|Etiopía; Italia; Eritrea|Second_Italo-Ethiopian_War
1938|30 de septiembre de 1938|treaty|Múnich entrega los Sudetes|Francia y el Reino Unido aceptan que Alemania tome parte de Checoslovaquia. El gobierno checoslovaco no se sienta a la mesa.|48.14, 11.57|Checoslovaquia; Alemania|Munich_Agreement
1939|23 de agosto de 1939|treaty|El pacto germano-soviético|Un protocolo secreto divide Europa oriental entre Hitler y Stalin. Polonia es invadida en septiembre y los países bálticos, anexionados en 1940.|55.75, 37.62|Polonia; Unión Soviética; Alemania; Estonia; Letonia; Lituania|Molotov–Ribbentrop_Pact
1945|2 de agosto de 1945|treaty|Potsdam desplaza Polonia hacia el oeste|Alemania pierde las tierras al este de los ríos Óder y Neisse. Millones de personas son expulsadas de sus casas.|52.42, 13.07|Polonia; Unión Soviética; Zona soviética de Alemania; Zonas occidentales de Alemania; Alemania|Potsdam_Agreement
1947|agosto de 1947|independence|La India se independiza y se divide|Nacen la India y Pakistán. La nueva línea provoca matanzas y el éxodo de entre 12 y 20 millones de personas, según las estimaciones.|28.61, 77.21|India; Pakistán; India británica|Partition_of_India
1948|14 de mayo de 1948|war|Se proclama el Estado de Israel|Varios países árabes entran en guerra. Los armisticios de 1949 dejan Gaza y Cisjordania bajo control egipcio y jordano. Cientos de miles de palestinos pierden su hogar.|32.07, 34.77|Israel; Palestina; Cisjordania; Gaza|1948_Arab–Israeli_War
1949|1949|fall|Dos Alemanias y una China comunista|Las zonas de ocupación alemanas se convierten en dos estados. En octubre, Mao proclama la República Popular y el gobierno derrotado se instala en Taiwán.|50.73, 7.1|Alemania Occidental; Alemania Oriental; China; Taiwán|History_of_Germany_(1945–1990)
1953|27 de julio de 1953|treaty|Un armisticio parte Corea|La línea de alto el fuego sustituye al paralelo 38. Nunca se ha firmado un tratado de paz.|37.96, 126.68|Corea del Norte; Corea del Sur|Korean_Armistice_Agreement
1954|21 de julio de 1954|treaty|Ginebra divide Vietnam|Francia se retira de Indochina. El paralelo 17 debía ser una línea provisional hasta unas elecciones que no se celebraron.|46.2, 6.14|Vietnam del Norte; Vietnam del Sur; Vietnam; Laos; Camboya|1954_Geneva_Conference
1960|1960|independence|El año de África|Diecisiete países consiguen la independencia, catorce de ellos antiguas colonias francesas. Casi todos heredan los límites coloniales.|6.45, 3.39|Nigeria; Malí; Níger; Chad; Senegal; República Democrática del Congo; Somalia; Madagascar|Year_of_Africa
1962|julio de 1962|independence|Argelia|Tras casi ocho años de guerra y 132 de dominio francés, un referéndum confirma la independencia.|36.75, 3.06|Argelia; Francia|Algerian_War
1967|junio de 1967|war|La guerra de los Seis Días|Israel ocupa Cisjordania, Gaza, el Sinaí y los altos del Golán. El Sinaí volverá a Egipto en 1982.|31.78, 35.23|Israel; Egipto; Cisjordania; Gaza; Siria; Jordania|Six-Day_War
1971|16 de diciembre de 1971|independence|Bangladés|Pakistán Oriental se separa después de nueve meses de guerra y de la intervención de la India.|23.73, 90.4|Bangladés; Pakistán; India|Bangladesh_Liberation_War
1975|1975|independence|Portugal deja África|La revolución de 1974 en Lisboa acelera el final del imperio. Angola, Mozambique, Cabo Verde y Santo Tomé se independizan en unos meses.|-8.84, 13.23|Angola; Mozambique; Portugal; Cabo Verde|Portuguese_Colonial_War
1976|2 de julio de 1976|union|Vietnam se reunifica|El norte había tomado Saigón en abril de 1975. Un año después, los dos estados forman uno solo.|10.78, 106.7|Vietnam; Vietnam del Norte; Vietnam del Sur|Reunification_of_Vietnam
1980|18 de abril de 1980|independence|Zimbabue|Acaba el gobierno de la minoría blanca de Rodesia después de una larga guerra y de un acuerdo firmado en Londres.|-17.83, 31.05|Zimbabue; Rodesia|Zimbabwe
1989|9 de noviembre de 1989|fall|Se abre el Muro de Berlín|Un anuncio confuso en televisión lleva a miles de personas a los puestos de control. Los guardias acaban por levantar las barreras.|52.52, 13.38|Alemania Oriental; Alemania Occidental|Fall_of_the_Berlin_Wall
1990|3 de octubre de 1990|union|Alemania vuelve a ser una|Los estados de la Alemania Oriental ingresan en la República Federal. Ese mismo año se unen los dos Yemen y se independiza Namibia.|52.52, 13.38|Alemania; Alemania Oriental; Alemania Occidental; Yemen; Namibia|German_reunification
1991|26 de diciembre de 1991|fall|Se disuelve la Unión Soviética|Quince repúblicas se convierten en estados. Los límites que antes eran internos pasan a ser fronteras internacionales.|55.75, 37.62|Unión Soviética; Rusia; Ucrania; Kazajistán; Bielorrusia; Uzbekistán|Dissolution_of_the_Soviet_Union
1992|1992|war|Yugoslavia se rompe|Eslovenia y Croacia habían salido en 1991. La guerra de Bosnia causa unos 100.000 muertos hasta el acuerdo de Dayton de 1995.|43.86, 18.43|Yugoslavia; Bosnia y Herzegovina; Croacia; Eslovenia; Macedonia|Breakup_of_Yugoslavia
1993|1 de enero de 1993|independence|Chequia y Eslovaquia se separan|Los dos gobiernos acuerdan dividir Checoslovaquia sin violencia y sin preguntar en un referéndum.|50.09, 14.42|Checoslovaquia; Chequia; Eslovaquia|Dissolution_of_Czechoslovakia
1993|abril de 1993|independence|Eritrea|Un referéndum supervisado por la ONU cierra treinta años de guerra. Etiopía se queda sin costa.|15.34, 38.93|Eritrea; Etiopía|1993_Eritrean_independence_referendum
2002|20 de mayo de 2002|independence|Timor Oriental|Tras una ocupación indonesia de 24 años y una administración de la ONU, se convierte en el primer estado soberano nuevo del siglo XXI.|-8.56, 125.57|Timor Oriental; Indonesia|East_Timor
2008|17 de febrero de 2008|independence|Kosovo se declara independiente|Muchos países lo reconocen. Serbia y otros, entre ellos España, no lo hacen.|42.67, 21.17|Kosovo; Serbia|2008_Kosovo_declaration_of_independence
2011|9 de julio de 2011|independence|Sudán del Sur|El 98,8 % de los votantes elige separarse después de décadas de guerra civil. La frontera con Sudán sigue sin cerrarse en varios tramos.|4.85, 31.6|Sudán del Sur; Sudán|2011_South_Sudanese_independence_referendum
2014|marzo de 2014|war|Rusia se anexiona Crimea|La Asamblea General de la ONU declara inválido el referéndum que lo justificaba. El mapa de 2019 sigue el criterio de su catálogo.|44.95, 34.1|Ucrania; Rusia|Annexation_of_Crimea_by_the_Russian_Federation
2019|febrero de 2019|treaty|Macedonia cambia de nombre|El acuerdo de Prespa con Grecia pone fin a un pleito de 27 años. Las fronteras no se mueven, pero sí el rótulo del mapa.|40.77, 21.08|Macedonia del Norte; Macedonia; Grecia|Prespa_Agreement
`

export const kinds = {
  war: { label: "Guerra", color: "#ff8a72" },
  treaty: { label: "Tratado", color: "#8ed4ff" },
  fall: { label: "Derrumbe", color: "#d3a9ff" },
  union: { label: "Unión o fundación", color: "#ffd781" },
  independence: { label: "Independencia", color: "#93e0a6" },
} as const
export type Kind = keyof typeof kinds
export type Happening = {
  id: string
  year: number
  date: string
  /** The date is conventional or debated. */
  about: boolean
  kind: Kind
  title: string
  text: string
  lat: number
  lon: number
  states: string[]
  url: string
}

const plain = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

export const happenings: Happening[] = rows
  .trim()
  .split("\n")
  .map((row) => {
    const [year, date, kind, title, text, place, states, page] = row.split("|")
    const [lat, lon] = place.split(",").map(Number)
    return {
      id: plain(title),
      year: Number(year),
      date: date.replace("~", ""),
      about: date.startsWith("~"),
      kind: kind as Kind,
      title,
      text,
      lat,
      lon,
      states: states.split("; "),
      url: "https://en.wikipedia.org/wiki/" + encodeURI(page).replace(/'/g, "%27"),
    }
  })
export const happeningById = new Map(happenings.map((h) => [h.id, h]))
