/** Every story by its address, and every stop by its own. */
export type StoryText = {
  title: string
  keywords: string
  intro: string
  stops: Record<string, [place: string, title: string, text: string]>
}
export const stories: Record<string, StoryText> = {
  grecia: {
    title: "Greece and its city-states",
    keywords:
      "Classical Greece Athens Persia Persian Wars Pericles Themistocles democracy Sparta Peloponnesian polis",
    intro:
      "How did so many independent cities manage to defend a sea together, only to end up fighting one another?",
    stops: {
      mileto: [
        "Miletus",
        "A sea of cities",
        "From Miletus you could sail to Athens, stopping at Greek-speaking islands along the way. On land, its neighbours obeyed the Persian king. When the Ionians rebelled around 499 BC, Athens and Eretria sent ships across the sea.",
      ],
      maraton: [
        "Marathon",
        "The plain beside the sea",
        "The Persians landed on a strip of flat land east of Athens. Mountains restrict the way into the interior of Attica. There, Athenians and Plataeans defeated the force sent by Darius I. Ten years later, Xerxes would return by land and by sea.",
      ],
      termopilas: [
        "Thermopylae",
        "A narrower pass",
        "Today several kilometres of plain separate the mountain from the gulf. In the time of Leonidas, the sea almost touched the slope. Spartans and other allies held the pass until a path allowed the Persians to surround them. River sediment has since pushed the coast away.",
      ],
      salamina: [
        "Salamis",
        "The trap in the strait",
        "After Athens was evacuated, Themistocles argued for fighting between the island of Salamis and the coast of Attica. There was barely room there for Xerxes’ great fleet to deploy. The strait turned the Persian advantage in numbers into a problem of manoeuvre.",
      ],
      delos: [
        "Delos",
        "The alliance’s treasury",
        "This small island in the Cyclades held the treasury of a league of cities allied against Persia. Some contributed ships and others money. Athens eventually moved the treasury to the Acropolis and punished cities that tried to leave the league.",
      ],
      atenas: [
        "Athens",
        "The city of Pericles",
        "Long walls protected the road from the Acropolis to the port of Piraeus. Even under siege, the city could receive grain by sea. As work began on the Parthenon, the assembly debated the fate of Athens. Women, resident foreigners and slaves were shut out.",
      ],
      esparta: [
        "Sparta",
        "A victory paid for by Persia",
        "In the valley of the Eurotas, Sparta sustained its army with the forced labour of the helots. To win at sea it needed something else. With Persian money it built a fleet that cut Athens’ grain route. The city surrendered in 404 BC.",
      ],
    },
  },
  "alejandro-magno": {
    title: "Alexander the Great",
    keywords: "Alexander of Macedon Macedonia Persia Darius III Philip conquests Hellenism Hellenistic",
    intro: "Follow the Macedonian army from the Aegean to the river its soldiers refused to cross.",
    stops: {
      pela: [
        "Pella",
        "Philip’s heir",
        "At the age of twenty, Alexander inherited from Philip II the kingdom of Macedon, a veteran army and an alliance of Greek cities. The gold on the map shows how far his power would reach by the time he died, thirteen years later. It all starts here, on the plain of Pella.",
      ],
      granico: [
        "River Granicus",
        "Crossing into Asia",
        "After crossing the Hellespont, Alexander found the Persian satraps on the far side of the Granicus. His cavalry crossed the river under attack. Victory opened up the coast of Asia Minor and allowed him to take the ports that Darius’s fleet needed.",
      ],
      gordio: [
        "Gordion",
        "The Gordian knot",
        "In the ancient capital of Phrygia, it was said that whoever undid the knot on a certain cart would rule Asia. One version has Alexander cutting it with his sword. Legend aside, the crossroads at Gordion let him gather his troops before crossing the Taurus.",
      ],
      iso: [
        "Gulf of Issus",
        "Darius at his back",
        "Once past the Amanus mountains, Darius III appeared behind the Macedonians. Alexander turned his troops around. The strip between the mountains and the Mediterranean left the Persians little room to deploy. Darius escaped, but his family was captured.",
      ],
      alejandria: [
        "Alexandria",
        "A city between two waters",
        "After the sieges of Tyre and Gaza, Alexander entered Egypt. Between Lake Mareotis and the island of Pharos he chose the site for a new city. With access to both the Mediterranean and the waterways of the Nile, Alexandria would become a great port of grain and of books.",
      ],
      gaugamela: [
        "Plain of Gaugamela",
        "Darius’s last battle",
        "Darius chose a plain east of the Tigris, near present-day Mosul, and had the ground levelled for his chariots. Alexander shifted his right wing and struck at a gap in the Persian centre. When Darius withdrew, the road to Babylon lay open.",
      ],
      persepolis: [
        "Persepolis",
        "The gates of Persia",
        "From the plains of Babylon and Susa, the road climbed through the Zagros. Resistance in a gorge slowed the advance on Persepolis. Once the city was taken, the palace burned. Ancient sources disagree on whether the fire was planned or set on impulse.",
      ],
      hidaspes: [
        "River Hydaspes",
        "The king and the elephants",
        "East of the Indus, King Porus guarded the bank of the Hydaspes, today’s Jhelum. Alexander feigned preparations opposite his camp while part of the army crossed upstream. After the battle he allowed Porus to go on ruling as an ally.",
      ],
      hifasis: [
        "River Hyphasis",
        "The frontier of exhaustion",
        "At the Hyphasis, today’s Beas, the soldiers refused to go any further east. They had spent years marching and fighting. Alexander gave way and ordered the return to the Indus. The dot marks the river only approximately. The exact position of the camp is unknown.",
      ],
      babilonia: [
        "Babylon",
        "A capital without an heir",
        "After travelling down the Indus river system, part of the army returned through the Gedrosian Desert. Alexander died in Babylon at the age of 32, leaving no successor able to command all his generals. Move on one stop to see what became of his conquests.",
      ],
      sucesores: [
        "Seleucia on the Tigris",
        "What was left of the empire",
        "The successors divided up the territories and then went to war with one another. Near Babylon, Seleucus founded Seleucia beside the Tigris. Ptolemy ruled in Egypt. The division produced a mosaic of kingdoms where Greek lived alongside local languages.",
      ],
    },
  },
  roma: {
    title: "Rome and its frontiers",
    keywords:
      "Rome Roman Empire Roman Republic Hannibal Julius Caesar Octavian Augustus Trajan Hadrian Constantine Byzantium",
    intro:
      "From the ford on the Tiber to Hadrian’s Wall. See how the sea and the rivers joined and divided the Roman world.",
    stops: {
      tiber: [
        "Rome",
        "The ford on the Tiber",
        "A short distance from the mouth, an island splits the river and makes it easier to cross. A small city grew up here between the Latins and the Etruscans. Roman tradition placed the expulsion of the last king, and the beginning of the Republic, in 509 BC.",
      ],
      cartago: [
        "Territory of Carthage",
        "The price of Zama",
        "Facing Sicily, Carthage could control much of the traffic by sea. After years of war in Italy, Hannibal returned to Africa and lost at Zama. Carthage kept its city and part of its African land, but gave up its possessions overseas.",
      ],
      rubicon: [
        "River Rubicon",
        "When crossing meant rebelling",
        "Between Cisalpine Gaul and Italy, a small river marked the limit of Caesar’s military command. Crossing it with troops started a civil war. The historical course of the river is still debated. The dot shows the one that bears the name Rubicon today.",
      ],
      accio: [
        "Actium",
        "A way out to sea",
        "At the mouth of the Ambracian Gulf, the fleet of Octavian and Agrippa trapped Mark Antony and Cleopatra. Its victory cleared the way to Egypt. After both had died in Alexandria, the Nile valley passed into the hands of Rome.",
      ],
      augusto: [
        "Rome",
        "The power of Augustus",
        "The Senate granted Octavian the title of Augustus. The magistrates and the Senate went on meeting, but the princeps controlled the legions in the provinces that mattered. A ship could sail from Hispania to Egypt without leaving his sphere of power.",
      ],
      danubio: [
        "Iron Gates",
        "Across the Danube",
        "The map shows the eve of the Dacian Wars. In this gorge the Romans carved a road into the rock. Downstream they built a bridge. Trajan turned the river that protected the frontier into the way into Dacia.",
      ],
      adriano: [
        "Northern Britain",
        "A wall with gates",
        "Between the Tyne estuary and the Solway Firth, Hadrian’s soldiers raised almost 120 kilometres of wall. Forts and guarded crossings made it possible to control the movement of people, livestock and goods on both sides of the frontier.",
      ],
      tetrarquia: [
        "Nicomedia",
        "Ruling from the frontier",
        "Diocletian often lived in Nicomedia, close to the routes to Persia and the Danube. With two augusti and two caesars, orders no longer always had to come from Rome. The divisions on the map are areas of responsibility within a single empire.",
      ],
      constantinopla: [
        "Bosphorus",
        "A new Rome",
        "Constantine inaugurated his capital on a peninsula protected by the Sea of Marmara and the Golden Horn. Ships from the Black Sea had to pass alongside it. The map for the year 400 already shows the two courts, one in the East and one in the West.",
      ],
      ravena: [
        "Ravenna",
        "The deposed emperor",
        "The marshes of the Adriatic protected the imperial residence at Ravenna. Here Odoacer deposed Romulus Augustulus. Within twenty years, Theodoric and the Ostrogoths would take the city. In Constantinople, Roman emperors went on ruling for centuries.",
      ],
    },
  },
  carlomagno: {
    title: "Charlemagne’s Europe",
    keywords: "Charlemagne Charles the Great Frankish kingdom Franks Carolingian Empire Verdun Roland",
    intro:
      "A Frankish king crosses the Alps. In the third generation, his grandsons divide up western Europe.",
    stops: {
      noyon: [
        "Noyon",
        "Two brothers, one kingdom",
        "When Pepin the Short died, each of his sons received part of the Frankish kingdom. Charles was proclaimed king at Noyon. Three years later his brother Carloman died. With the kingdom reunited, Charles could concentrate his armies on both sides of the Rhine.",
      ],
      pavia: [
        "Pavia",
        "The Iron Crown",
        "Called on by Pope Adrian I, Charles crossed the Alps and besieged Pavia, the capital of the Lombards. When the city surrendered he took the title of king of the Lombards. Whoever guarded the Alpine passes could link the Po plain with the Frankish lands.",
      ],
      roncesvalles: [
        "Western Pyrenees",
        "The ambush of Roland",
        "On the retreat from the expedition to Zaragoza, the Frankish column strung out through the Pyrenean passes. According to Einhard, the Basques attacked the rearguard and Roland was killed. Centuries later, the chanson de geste turned the ambush into a battle against Muslims.",
      ],
      sajonia: [
        "Weser valley",
        "The Saxon war",
        "The baptism of the Saxon leader Widukind was a political victory for Charles. Resistance continued into the early 9th century. Campaigns, forced conversions and deportations pushed the limit of Frankish rule towards the Elbe.",
      ],
      roma: [
        "Rome",
        "An emperor at Christmas",
        "On Christmas Day, Leo III placed the imperial crown on Charles’s head in St Peter’s. In Constantinople, Empress Irene was on the throne. Reviving a Roman title in the West opened a dispute over who could be called emperor.",
      ],
      aquisgran: [
        "Aachen",
        "The palace by the waters",
        "Charles had chosen an ancient spa town as the site for his palace. The octagonal chapel, inspired by models in Ravenna, still stands. He was buried there. On his death he was succeeded by his son Louis the Pious.",
      ],
      verdun: [
        "Verdun",
        "Shared among the grandsons",
        "Charles the Bald received the west and Louis the German the east. Lothair was given a long strip from the North Sea to Italy, along with the imperial title. The map for 900 shows the result of further partitions after the Verdun agreement.",
      ],
    },
  },
  colon: {
    title: "Columbus and the Atlantic",
    keywords:
      "Christopher Columbus 1492 first voyage discovery America Guanahani Pinta Niña Santa María Caribbean Taíno",
    intro:
      "A voyage under sail, the inhabited islands of the Caribbean and a line that two crowns drew in the ocean.",
    stops: {
      palos: [
        "Palos de la Frontera",
        "Heading west",
        "The expedition left the estuary of the Tinto and the Odiel. The Santa María, the Pinta and the Niña were looking for a western route to Asia in the service of the Crown of Castile. Columbus had calculated a distance far shorter than the one that really separates Europe from Asia by the west.",
      ],
      gomera: [
        "La Gomera",
        "The path of the trade winds",
        "After repairing the Pinta’s rudder and taking on supplies, the ships left La Gomera. At this latitude the trade winds blow to the west. To get back to Europe, sailors would have to look for favourable winds much further north.",
      ],
      guanahani: [
        "Guanahani · Bahamas",
        "The island had a name",
        "The Lucayans, part of the Taíno world, gave the name Guanahani to the island where the newcomers landed. Columbus called it San Salvador. Several islands have been proposed as the landing place. The dot represents one of the hypotheses.",
      ],
      cuba: [
        "North-eastern Cuba",
        "Looking for the mainland",
        "On the Cuban coast, Columbus believed he was near the lands of the Great Khan. His envoys found farming communities, trading networks and the use of tobacco. The islanders travelling on board, some of them taken by force, acted as interpreters.",
      ],
      navidad: [
        "North coast of Hispaniola",
        "The wreck of the Santa María",
        "The ship ran aground on Christmas Eve. With the help of the people of the cacique Guacanagarí, the sailors saved part of the cargo. They used her timbers to build the fort of La Navidad. Columbus left 39 men there. None was still alive when he returned.",
      ],
      regreso: [
        "Palos de la Frontera",
        "The way home",
        "From the Caribbean, the Niña and the Pinta sailed north to catch the westerlies. A storm separated them. Columbus called at the Azores and Lisbon before returning to Palos. In the autumn he would go back to the Caribbean at the head of seventeen ships.",
      ],
      tordesillas: [
        "Tordesillas",
        "A line at 370 leagues",
        "Castile and Portugal agreed to place a line from pole to pole, 370 leagues west of the Cape Verde islands. Longitude was hard to measure on the high seas, and the starting point was ambiguous. The peoples affected by the division took no part in the treaty.",
      ],
    },
  },
  "espana-imperial": {
    title: "Imperial Spain",
    keywords:
      "Spanish Empire Hispanic Monarchy Charles I Emperor Charles V Philip II Flanders tercios Spanish hegemony Habsburg",
    intro:
      "From Ghent to Utrecht. How did a single monarch rule territories with different laws, taxes and borders?",
    stops: {
      gante: [
        "Ghent",
        "A scattered inheritance",
        "Charles was born in Ghent and grew up in the Low Countries. In 1516 he took on the crowns of Castile and Aragon, together with his mother Joanna. The Burgundian inheritance of his father was joined to the lands of his maternal grandparents. Each territory kept its own institutions and laws.",
      ],
      francfort: [
        "Frankfurt",
        "An elected emperor",
        "Seven electors chose Charles as emperor. He was Charles I in his Spanish kingdoms and Charles V in the Empire. Hundreds of princes, bishops and cities ruled within the highlighted area. The imperial title did not turn their lands into Spanish possessions.",
      ],
      pavia: [
        "Pavia",
        "A captured king",
        "The imperial army defeated Francis I of France and took him prisoner near Pavia. The struggle centred on the wealthy Duchy of Milan. The Po valley linked the ports of Liguria with the Alpine passes and the Habsburg lands.",
      ],
      augsburgo: [
        "Augsburg",
        "The limits of victory",
        "Charles had defeated the Protestant princes at Mühlberg in 1547. Eight years later, the Peace of Augsburg accepted that territorial rulers could choose between Catholicism and Lutheranism. Winning a battle was not enough to impose religious unity.",
      ],
      bruselas: [
        "Brussels",
        "Two branches of the Habsburgs",
        "In his abdications, Charles handed Philip II the Low Countries, the Spanish crowns and the possessions in Italy and the Americas. His brother Ferdinand received the imperial title. The map for 1600 already includes Portugal, which Philip acquired years later.",
      ],
      milan: [
        "Milan",
        "The Spanish Road",
        "The Duke of Alba led his tercios from Milan to Brussels by way of the Mont Cenis pass, Savoy, the Franche-Comté, Lorraine and Luxembourg. Over almost a thousand kilometres of marching, the Crown had to negotiate passage through other rulers’ lands, buy bread and secure lodgings.",
      ],
      lisboa: [
        "Lisbon",
        "One king for two empires",
        "After the Portuguese succession crisis, Philip II’s troops won at Alcântara, at the gates of Lisbon. In 1581 the Cortes of Tomar recognised him as Philip I of Portugal. During the union, Portugal kept its laws and the administration of its overseas empire.",
      ],
      armada: [
        "English Channel",
        "The Armada and the tides",
        "The fleet from the Iberian Peninsula was meant to join up with the army of Flanders. Sandbanks, Dutch ships and English attacks prevented the troops from embarking. After Gravelines, the Armada sailed around Scotland and Ireland. On the way home, storms multiplied the losses.",
      ],
      breda: [
        "Breda",
        "The keys of Breda",
        "After months of blockade, Justin of Nassau surrendered Breda to Ambrogio Spinola, who served Philip IV. Velázquez turned the handing over of the keys into an image of victory. The Dutch recovered the town in 1637. The map shows the division after the war.",
      ],
      restauracion: [
        "Lisbon",
        "Portugal breaks the union",
        "While the Monarchy was fighting on several fronts and facing a rebellion in Catalonia, a conspiracy in Lisbon proclaimed John IV of Braganza king. The end of the dynastic union led to war. The Spanish Crown recognised Portuguese independence in 1668.",
      ],
      munster: [
        "Münster",
        "The end of an eighty-year war",
        "In Münster, Philip IV recognised the sovereignty of the United Provinces. The southern Netherlands remained under his authority. After decades of war, an international border separated territories that Charles V had ruled together.",
      ],
      pirineos: [
        "Pheasant Island",
        "An island for two crowns",
        "In the middle of the Bidasoa, the envoys of Philip IV and Louis XIV signed the peace. France received Roussillon and part of Cerdanya, among other territories. The map shows the moment before the agreement. A later negotiation left Llívia in Spanish hands.",
      ],
      utrecht: [
        "Utrecht",
        "Europe’s new balance",
        "Philip V kept the Spanish Crown and the possessions in the Americas. The agreements of 1713 and 1714 gave Austria the Spanish Netherlands, Milan, Naples and Sardinia. Savoy received Sicily, and Great Britain gained Gibraltar and Menorca. The overseas empire outlived the retreat in Europe.",
      ],
    },
  },
  "ruta-de-la-plata": {
    title: "Silver across two oceans",
    keywords:
      "Imperial Spain Spanish Empire colonisation colonization conquest Mexico Tenochtitlan Peru Americas Philippines silver Viceroyalty Manila galleon",
    intro:
      "A coin minted in the Americas could pay for Chinese silk. Follow the ports, the mines and the labour that made it possible.",
    stops: {
      sevilla: [
        "Seville",
        "An inland port",
        "The Guadalquivir allowed seagoing ships to reach Seville. Here the Crown set up the Casa de la Contratación to register the goods, pilots and passengers of the American routes. The records of that traffic are kept in the Archivo General de Indias.",
      ],
      tenochtitlan: [
        "Mexico-Tenochtitlan",
        "The siege of the island",
        "The canals and causeways of Lake Texcoco protected the Mexica capital. Cortés and his Indigenous allies, among them thousands of Tlaxcalans, blockaded the city by land and water. The fall of Tenochtitlan and the smallpox epidemic upset the balance of power in Mesoamerica.",
      ],
      cuzco: [
        "Cusco",
        "The road through the Andes",
        "The roads leading out of Cusco joined the four regions of Tawantinsuyu. After the war between Huáscar and Atahualpa, Pizarro and his allies occupied the capital. Inca resistance held on to a centre of power in Vilcabamba until 1572.",
      ],
      potosi: [
        "Potosí",
        "The mountain of silver",
        "More than four thousand metres above sea level, the veins of Cerro Rico fed an enormous city. The colonial administration reorganised the mita, a system of compulsory labour in shifts. Whole Andean communities had to send workers to the mines and the refining mills.",
      ],
      cebu: [
        "Cebu",
        "Finding the way back",
        "Crossing the Pacific to the west was easier than returning. In June the San Pedro left Cebu with Andrés de Urdaneta on board. The expedition headed far into the North Pacific in search of westerly winds and set course for the American coast.",
      ],
      acapulco: [
        "Acapulco",
        "The return voyage",
        "The San Pedro reached Acapulco after four months. Her voyage documented the way back that would sustain trade across the Pacific. Goods were unloaded in the port, and some of them continued overland to Veracruz to cross the Atlantic.",
      ],
      manila: [
        "Manila",
        "Silver for silk",
        "From the founding of the Spanish city on the settlement of Maynila, Chinese merchants brought silk and porcelain to the bay. They were paid for in American silver. Manila relied on New Spain for money and reinforcements from across the Pacific.",
      ],
      portobelo: [
        "Portobelo",
        "The neck of the isthmus",
        "Silver from Peru travelled up the Pacific to Panama. It then crossed the isthmus by mule train or along the Chagres River. On the Caribbean side, the fairs of Portobelo brought merchants together with the fleets that sailed to Spain.",
      ],
      havana: [
        "Havana",
        "A port for the fleets",
        "At the entrance to the Gulf of Mexico, Havana had served for centuries as the meeting point for ships returning to Europe. In 1783 Spain recovered the Floridas. On the mainland, the Crown had divided its possessions into four great viceroyalties.",
      ],
      ayacucho: [
        "Pampa de Quinua",
        "The end of the viceregal army",
        "On a plateau east of Ayacucho, the forces of Antonio José de Sucre defeated the royalist army. The capitulation broke Spain’s main military power in South America. A few strongholds held out for another two years. The map shows the continent in the middle of the war.",
      ],
      "manila-1898": [
        "Manila Bay",
        "The treaty of 1898",
        "In the Philippines, revolutionaries had proclaimed independence in June. In December Spain ceded the archipelago, Puerto Rico and Guam to the United States and gave up its sovereignty over Cuba. Resistance to the new American rule led to another war.",
      ],
    },
  },
  "east-india-company": {
    title: "The East India Company",
    keywords:
      "East India Company EIC British English India trade Robert Clive Mughal Empire Raj Bengal sepoys",
    intro: "How a company of London merchants ended up collecting taxes and keeping armies in Asia.",
    stops: {
      londres: [
        "London",
        "A royal charter",
        "Elizabeth I granted a group of English merchants a monopoly over her subjects’ trading voyages to much of Asia. Investors shared the risk of losing ships and cargoes. Its Dutch rival, known as the VOC, would be founded two years later.",
      ],
      surat: [
        "Surat",
        "Permission to trade",
        "At the mouth of the Tapti, Surat linked the textile workshops of Gujarat with the Arabian Sea. The English were given permission to keep a factory here. In the Mughal Empire, a factory was a trading post with warehouses and agents, subject to the local authorities.",
      ],
      madras: [
        "Madras",
        "The fortified factory",
        "On the Coromandel Coast, an agreement with the local authorities allowed Fort St George to be built. Districts of weavers and merchants grew up around it. Bearing arms and raising walls became part of the business of exporting Indian textiles.",
      ],
      bombay: [
        "Bombay",
        "A port for rent",
        "Portugal gave Bombay to the English Crown as part of the dowry of Catherine of Braganza. Charles II leased it to the Company for ten pounds a year. Its natural harbour would eventually replace Surat as the centre of operations on the west coast.",
      ],
      plassey: [
        "Plassey",
        "A secret alliance",
        "In the Ganges delta, Robert Clive plotted the downfall of the nawab of Bengal with Mir Jafar and other members of the local elite. At Plassey, much of the nawab’s army stood aside. Victory allowed the Company to decide who would sit on the throne.",
      ],
      buxar: [
        "Buxar",
        "The struggle for the Ganges",
        "Close to the river, the Company’s army defeated the allied forces of the Mughal emperor, the nawab of Awadh and the deposed ruler of Bengal. Victory gave it bargaining power over one of the richest farming regions in the world.",
      ],
      allahabad: [
        "Allahabad",
        "The right to collect",
        "Emperor Shah Alam II granted the Company the diwani, the right to collect revenue in Bengal, Bihar and Orissa. The income could pay for new troops and purchases of goods. The map for 1783 simplifies jurisdictions that overlapped in practice.",
      ],
      boston: [
        "Boston Harbor",
        "The tea that joined two empires",
        "Parliament allowed the Company to sell tea in the North American colonies on favourable terms. The tax remained in force. In Boston, opponents threw 342 chests of tea into the harbour. The troubles of a London company had crossed the Atlantic.",
      ],
      canton: [
        "Canton",
        "Opium, silver and tea",
        "In Calcutta the Company auctioned opium produced under its monopoly in India. Private traders smuggled it into China. When Lin Zexu seized and destroyed shipments near Canton, the British government responded with force and the First Opium War began.",
      ],
      meerut: [
        "Meerut",
        "The soldiers rebel",
        "Sepoys of the Bengal Army mutinied in Meerut and marched on Delhi. Grievances over annexations, land and religion added to the conflict about the new cartridges. The rebellion drew in civilians, princes and troops across much of northern India.",
      ],
      calcuta: [
        "Calcutta",
        "From the Company to the Crown",
        "In 1858 Parliament transferred the government of British India to the Crown. Under the Raj, directly administered provinces existed alongside princely states that kept their dynasties. The Company, stripped of its political power, was dissolved in 1874.",
      ],
    },
  },
  "trece-colonias": {
    title: "The Thirteen Colonies",
    keywords:
      "Thirteen colonies 13 colonies American Revolution Revolutionary War United States independence British North America George Washington Thomas Jefferson",
    intro:
      "From the settlements on the coast to independence. Explore the thirteen states on the map for 1783.",
    stops: {
      jamestown: [
        "Jamestown",
        "An island in the James River",
        "The English colonists chose a sheltered anchorage in the lands of the Powhatan confederacy. They depended on their neighbours for food. Later, tobacco farming multiplied the demand for land and labour in Virginia and then in Maryland.",
      ],
      virginia: [
        "Point Comfort",
        "People turned into merchandise",
        "An English privateer landed in Virginia with a group of Africans who had been captured in Angola and seized from a Portuguese slave ship. Over the 17th century, colonial laws would make slavery a hereditary condition defined by the status of the mother.",
      ],
      plymouth: [
        "Patuxet · Plymouth",
        "A winter in Patuxet",
        "The Mayflower’s passengers settled in a Wampanoag village that had been devastated by an epidemic. An alliance with Ousamequin, known as Massasoit, helped them to survive. Plymouth would eventually become part of Massachusetts. New England also included New Hampshire, Rhode Island and Connecticut.",
      ],
      manhattan: [
        "Manhattan",
        "New Amsterdam changes its name",
        "The English took the Dutch colony and renamed its port New York. The Hudson gave access to the interior and to the fur trade. Among the middle colonies, New Jersey, Pennsylvania and Delaware would fill the space between New England and Chesapeake Bay.",
      ],
      savannah: [
        "Savannah",
        "The last of the thirteen",
        "South of Virginia and Maryland, North Carolina and South Carolina had already separated. Oglethorpe founded Savannah in 1733. Georgia would serve as a barrier against Spanish Florida. Look for the Savannah River on this map from before the city was founded.",
      ],
      apalaches: [
        "Appalachian Mountains",
        "A border along the summits",
        "After the Seven Years’ War, a British proclamation restricted new settlements west of the Appalachian watershed. The Crown wanted to limit conflict with the Indigenous nations. Settlers and speculators demanded access to those lands.",
      ],
      boston: [
        "Boston",
        "The Company’s chests",
        "The Tea Act gave the East India Company advantages without removing the tax that had provoked protests. A group of colonists boarded three ships and threw their cargo into the harbour. Parliament closed Boston to trade, and the other colonies organised a common response.",
      ],
      lexington: [
        "Lexington and Concord",
        "The road to Concord",
        "A British column left Boston to destroy the militias’ supplies. Shooting broke out at Lexington. At Concord the militiamen returned fire, and during the retreat they harried the soldiers all along the road. The war had begun.",
      ],
      filadelfia: [
        "Philadelphia",
        "Thirteen states declare themselves free",
        "Congress voted for independence on 2 July and approved the text of the Declaration on 4 July. The promise of equality coexisted with slavery and with the political exclusion of women. The boundaries on the map are those recognised seven years later, at the end of the war.",
      ],
      yorktown: [
        "Yorktown",
        "The sea route closed",
        "Cornwallis’s army dug in between the York River and Chesapeake Bay. The French fleet cut off its way out. Washington and Rochambeau tightened the siege on land until the British surrendered. Almost two years would pass before the final treaty.",
      ],
      paris: [
        "Atlantic coast",
        "The thirteen on the map",
        "In Paris, Great Britain recognised independence and accepted the Mississippi as the western boundary along much of its course. Indigenous peoples were left out of the negotiation. Explore the thirteen states, and look at Vermont, which was still a separate republic.",
      ],
    },
  },
  "destino-manifiesto": {
    title: "Manifest Destiny",
    keywords:
      "Manifest Destiny westward expansion US USA United States Texas Louisiana Mexican War Oregon California O Sullivan Indigenous dispossession",
    intro:
      "The phrase was born in 1845. The purchases, expulsions and wars that carried the border to the Pacific had begun long before.",
    stops: {
      ohio: [
        "Ohio Valley",
        "The land across the river",
        "Congress created a path for turning federal territories into states. In the Northwest, between the Great Lakes and the Ohio, it banned slavery, with an exception as punishment for crimes. Nations such as the Shawnee and the Miami resisted the occupation of their lands.",
      ],
      luisiana: [
        "New Orleans",
        "The port worth a continent",
        "Jefferson wanted to secure New Orleans for the farmers of the Mississippi. Napoleon offered to sell the whole of Louisiana for fifteen million dollars. The purchase almost doubled the area claimed by the United States. The peoples who lived there had not sold their lands.",
      ],
      misuri: [
        "St Louis",
        "A line for slavery",
        "Admitting Missouri as a slave state threatened the balance in the Senate. The compromise admitted Maine as a free state and drew the parallel 36° 30′ as the limit of slavery in the rest of the Louisiana Purchase. Missouri joined in 1821.",
      ],
      traslado: [
        "New Echota",
        "A nation with its own capital",
        "The assembly, the court and the printing press of the Cherokee Nation were here. The Removal Act of 1830 gave the president power to negotiate exchanges of land. Pressure, fraud and military intervention turned those agreements into instruments of expulsion.",
      ],
      lagrimas: [
        "Tahlequah",
        "The Trail of Tears",
        "Thousands of Cherokee people were forced to march west. Whole families died of hunger, cold and disease along several routes during 1838 and 1839. Around Tahlequah, the survivors rebuilt their institutions in Indian Territory.",
      ],
      osullivan: [
        "New York",
        "A phrase to justify expansion",
        "The journalist John L. O’Sullivan wrote that spreading across the continent was the “manifest destiny” of the United States. He was arguing for the annexation of Texas. The phrase presented as the will of Providence a policy that was disputed even within the country.",
      ],
      texas: [
        "Austin",
        "Nueces or Rio Grande?",
        "The United States admitted Texas in December. Texas claimed the Rio Grande, known in Mexico as the Río Bravo. Mexico rejected the annexation and placed the limit of Texas at the Nueces, further north. The arrival of American soldiers in the disputed strip came before the war.",
      ],
      oregon: [
        "Strait of Juan de Fuca",
        "The parallel that turns aside",
        "The United States and Great Britain extended the 49th parallel to the west. On reaching the sea, the border turned south through the channels of the Pacific to leave the whole of Vancouver Island in British hands. The choice of the exact channel would still cause disputes.",
      ],
      "guadalupe-hidalgo": [
        "Guadalupe Hidalgo",
        "The Mexican Cession",
        "After Mexico City was occupied, the treaty set part of the border along the Rio Grande. Mexico ceded Alta California and New Mexico in return for fifteen million dollars. Thousands of Mexican families came under another sovereignty without having moved.",
      ],
      california: [
        "Coloma",
        "Gold in the Sierra",
        "A gold find beside Sutter’s sawmill in 1848 set off a worldwide migration. California joined the Union in 1850 as a free state. Mining altered the rivers, and the advance of the settlers brought violence and massacres of Indigenous peoples.",
      ],
      kansas: [
        "Kansas River valley",
        "Who decides in Kansas?",
        "The Kansas–Nebraska Act left the question of slavery to the settlers of the two territories. Supporters and opponents mobilised to control the vote. The violence in Kansas foreshadowed the Civil War.",
      ],
      promontory: [
        "Promontory Summit",
        "Two tracks meet",
        "The rails of the Central Pacific and the Union Pacific met in Utah. Workers from China, Ireland and elsewhere had opened a way through mountains and deserts. The railway sped up the occupation of the plains and the destruction of the bison herds.",
      ],
    },
  },
}

/** What a highlighted area on the map stands for. */
export const captions: Record<string, string> = {
  "Polis griegas": "Greek city-states",
  "Dominios aqueménidas": "Achaemenid lands",
  "Extensión en 323 a. C.": "Extent in 323 BC",
  "Reinos de los sucesores": "Kingdoms of the successors",
  "República romana": "Roman Republic",
  "Imperio romano": "Roman Empire",
  "Gobierno de Diocleciano": "Diocletian’s government",
  "Imperio romano de Oriente": "Eastern Roman Empire",
  "Ostrogodos en Italia": "Ostrogoths in Italy",
  "Imperio carolingio en 800": "Carolingian Empire in 800",
  "Herencia carolingia en 900": "Carolingian inheritance in 900",
  "Pueblos taínos · área aproximada": "Taíno peoples · approximate area",
  "Corona de Castilla": "Crown of Castile",
  "Coronas firmantes": "Signatory crowns",
  "Algunos dominios en Europa en 1600": "Some European possessions in 1600",
  "Algunos dominios en Europa en 1650": "Some European possessions in 1650",
  "Parte de la herencia de Carlos": "Part of Charles’s inheritance",
  "Sacro Imperio · jurisdicción imperial": "Holy Roman Empire · imperial jurisdiction",
  "Ducado en disputa": "Disputed duchy",
  "Sacro Imperio": "Holy Roman Empire",
  "Coronas reunidas bajo un monarca": "Crowns united under one monarch",
  "Países Bajos españoles en 1650": "Spanish Netherlands in 1650",
  "Provincias Unidas reconocidas en 1648": "United Provinces, recognised in 1648",
  "Territorios transferidos a Austria": "Territories transferred to Austria",
  "Virreinatos de la Corona en 1783": "Viceroyalties of the Crown in 1783",
  "Nueva España en 1530": "New Spain in 1530",
  "Tahuantinsuyo antes de la conquista": "Tawantinsuyu before the conquest",
  "Virreinato del Perú en 1600": "Viceroyalty of Peru in 1600",
  "Filipinas en el mapa de 1650": "The Philippines on the map for 1650",
  "Zonas de la Compañía en 1783": "Company territory in 1783",
  "Bengala en 1783": "Bengal in 1783",
  "Imperio mogol en 1650": "Mughal Empire in 1650",
  "Dominios de la Compañía en 1815": "Company possessions in 1815",
  "Raj británico en 1871": "British Raj in 1871",
  "Los trece estados en 1783": "The thirteen states in 1783",
  "Colonias británicas en 1715": "British colonies in 1715",
  "Estados Unidos en 1783": "United States in 1783",
  "Territorio del Noroeste": "Northwest Territory",
  "Compra de Luisiana": "Louisiana Purchase",
  "Territorio Indio en 1838": "Indian Territory in 1838",
  "Reclamación texana en 1845": "Texan claim in 1845",
  "Cesión mexicana de 1848": "Mexican Cession of 1848",
  "California en 1850": "California in 1850",
  "Nuevos territorios": "New territories",
  "Territorio de Utah": "Utah Territory",
}

/** The paintings that open each story. */
export const art: Record<string, [title: string, author?: string]> = {
  grecia: ["Phidias Showing the Frieze of the Parthenon to his Friends"],
  "alejandro-magno": ["Alexander Cuts the Gordian Knot"],
  roma: ["The Death of Julius Caesar"],
  carlomagno: ["The Coronation of Charlemagne", "Anonymous, 14th century"],
  colon: ["Landing of Columbus"],
  "espana-imperial": ["The Surrender of Breda"],
  "ruta-de-la-plata": ["The Chamorro Receive the Manila Galleon", "Boxer Codex, around 1590"],
  "east-india-company": ["Shah Alam Conveying the Grant of the Diwani to Lord Clive"],
  "trece-colonias": ["Declaration of Independence"],
  "destino-manifiesto": ["American Progress"],
}
