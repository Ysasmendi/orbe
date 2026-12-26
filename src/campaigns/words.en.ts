import type { Tale } from "./model.ts"

export const words: Record<string, Tale> = {
  troya: {
    title: "Troy",
    subtitle: "A thousand ships for one city",
    years: "Around 1200 BC",
    lead: "The most famous war in Greece may never have happened, at least not as Homer told it. But the city existed, it burnt, and it has been dug up. Here the poem and the ruins travel together.",
    big: [
      ["1,186", "ships in the catalogue of the Iliad"],
      ["29", "contingents, with 46 captains"],
      ["0", "definite proofs of a Greek attack"],
    ],
    method:
      "The ships and their harbours come from book 2 of the Iliad. Several of those towns are only known from the poem, so their place on the map is approximate. The routes are Orbe’s reconstruction. There is no map of territories for this age: the oldest one in Orbe is from 500 BC.",
    stages: {
      catalogo: {
        date: "According to legend",
        title: "The list of the ships",
        text: "Homer stops the Iliad to call the roll. He names each Greek people, its chiefs and its ships. The area of each circle is the number of ships. Agamemnon, king of Mycenae, brings a hundred. Odysseus, from little Ithaca, only twelve.",
        figure: ["100", "ships come from Mycenae, more than anyone"],
        doubt:
          "It is poetry, not a register. Some scholars think it keeps memories of the geography of earlier centuries.",
      },
      aulide: {
        date: "According to legend",
        title: "Everyone to Aulis",
        text: "The fleets gather at Aulis, a sheltered bay facing the island of Euboea. And there they stay, because no wind blows. In the myth, the goddess Artemis demands that Agamemnon sacrifice his daughter Iphigenia.",
        doubt: "Aulis is a real place. Only the poems tell of the fleet gathering there.",
      },
      travesia: {
        date: "According to legend",
        title: "Ten years before the walls",
        text: "The fleet crosses the Aegean from island to island and lands beside the Dardanelles. Whoever ruled that strait watched the way to the Black Sea. The Iliad only tells a few weeks of the last year: the rage of Achilles and the death of Hector.",
        figure: ["10", "years is how long the siege lasts in the legend"],
      },
      caballo: {
        date: "According to legend",
        title: "The horse is not in the Iliad",
        text: "The Iliad ends with Hector’s funeral, before the city falls. The wooden horse appears in the Odyssey and, centuries later, in the Aeneid by the Roman poet Virgil, who tells it in the most detail.",
        doubt: "There is no trace of the horse, and no way to know whether something real inspired it.",
      },
      ruinas: {
        date: "Around 1180 BC",
        title: "A city that really burnt",
        text: "On the hill of Hisarlik, in Turkey, there are several Troys, one on top of another. The one called VI fell around 1300 BC with signs of an earthquake. VIIa burnt around 1180 BC and shows signs of attack. The Hittites knew a city called Wilusa, and many identify it with this one.",
        doubt:
          "There was destruction. Nobody knows who caused it. In 1870 Heinrich Schliemann opened a trench that cut away part of the very layers he was looking for.",
      },
      despues: {
        date: "Around 1150 BC",
        title: "The winners fall too",
        text: "In those same decades the Greek palaces and the Hittite empire collapse. Specialists argue about the mix of causes: droughts, earthquakes, invasions, broken trade. For centuries hardly anyone writes in Greece. The story of Troy survives in song.",
        doubt: "Dates for this age shift by several decades depending on the method.",
      },
    },
  },
  termopilas: {
    title: "300",
    subtitle: "Xerxes against Greece",
    years: "480 to 479 BC",
    lead: "The king of Persia crosses from Asia to Europe with one of the largest armies of ancient times. A handful of Greek cities, which could not stand each other, decide to face him. The famous three hundred were not alone.",
    big: [
      ["7,000", "Greeks, more or less, held the pass"],
      ["300", "were the Spartans of Leonidas"],
      ["3", "days of battle at Thermopylae"],
    ],
    method:
      "Almost everything comes from Herodotus, a Greek who wrote a few decades later. We do not have the Persian account. The routes join the places he names. The background is the map of 500 BC and, at the end, that of 400 BC.",
    stages: {
      canal: {
        date: "483 to 480 BC",
        title: "A canal to avoid the cape",
        text: "Years earlier a Persian fleet had been wrecked against Mount Athos. Xerxes does not want that again and has a canal dug across the isthmus. For centuries people doubted that it existed. In the nineties of the 20th century, geophysicists found it under the sand.",
        figure: ["2 km", "long and about 30 metres wide"],
      },
      puentes: {
        date: "Spring of 480 BC",
        title: "A bridge made of ships",
        text: "To pass from Asia to Europe, the engineers tie hundreds of ships together and lay a road on top. Herodotus says that a storm broke the first ones and that Xerxes had the sea whipped. At Doriscus the king counts his army.",
        figure: ["2,641,610", "fighters, says Herodotus"],
        doubt:
          "Nobody believes that number. Modern estimates run from about 100,000 to 300,000, and one reaches 500,000.",
      },
      terma: {
        date: "Summer of 480 BC",
        title: "Three months along the coast",
        text: "An army like this empties the wells and barns wherever it goes. So it moves beside the sea, where ships can bring it food. That is its strength and also its weak point: without a fleet, there is no army.",
        figure: ["600 km", "roughly, as far as Therme, in about three months"],
        doubt: "The Persian fleet had 1,207 triremes according to Herodotus. That is debated too.",
      },
      paso: {
        date: "August or September of 480 BC",
        title: "Three days in a corridor",
        text: "Between the mountain and the sea there was barely room for a cart. There, being many is no use. Some 7,000 Greeks hold out for two days, until a local shows the Persians a path round the back. Leonidas stays with 300 Spartans, 700 Thespians and 400 Thebans.",
        figure: ["1,400", "stayed on the last day, not three hundred"],
        doubt:
          "The exact day is debated. Today the pass is no longer narrow: rivers have pushed the sea back several kilometres.",
      },
      atenas: {
        date: "September of 480 BC",
        title: "Athens, empty and in flames",
        text: "With the pass open, nothing protects Athens. People flee by boat to Salamis and other cities. The Persians burn the temples on the Acropolis. From the island, the Athenians watch the smoke of their own city.",
      },
      salamina: {
        date: "Late September of 480 BC",
        title: "The trap in the strait",
        text: "Themistocles sends word to Xerxes that the Greeks are about to escape. It is a lie. The Persian fleet enters the strait by night to close it and, at dawn, its ships get in each other’s way. Xerxes watches it all from the shore.",
        figure: ["≈ 375", "Greek ships against 600 to 800 Persian ones"],
        doubt: "The numbers of ships and the day, 26 or 27, are estimates.",
      },
      platea: {
        date: "August of 479 BC",
        title: "It did not end at Thermopylae",
        text: "Xerxes goes back to Asia but leaves an army in Greece. The next year the Greek cities gather theirs and defeat it at Plataea. Around the same dates the Greek fleet wins at Mycale, already on the coast of Asia.",
        figure: ["70,000 to 120,000", "Persians, by modern estimates"],
        doubt: "Herodotus gives 300,000 Persians. Historians cut that figure a lot.",
      },
      despues: {
        date: "Map of 400 BC",
        title: "Persia is still there",
        text: "Compare the two maps: the Persian empire hardly changes. What changes is Greece. Athens builds a league of cities against Persia, charges its allies and ends up ruling them. Out of that comes the war with Sparta.",
      },
    },
  },
  alejandro: {
    title: "Alexander the Great",
    subtitle: "Eleven years without going home",
    years: "334 to 323 BC",
    lead: "He leaves Macedonia at about twenty-one. He defeats the largest empire known, reaches India and dies in Babylon before turning thirty-three.",
    big: [
      ["48,100", "foot soldiers when he crossed to Asia"],
      ["6,100", "horsemen"],
      ["32", "years old when he died"],
    ],
    method:
      "The accounts that remain were written centuries later, from witnesses whose books are lost. The large cities are well placed; the roads between them are approximate. The background is the map of 400 BC until Alexander dies: there is none for the years of the conquest.",
    stages: {
      granico: {
        date: "May 334 BC",
        title: "Crossing to Asia",
        text: "Alexander passes the Hellespont in 120 ships and looks for a fight as soon as he can. At the river Granicus he charges at the head of his cavalry and is almost killed. Victory opens the cities of the coast to him, many of them Greek.",
        figure: ["120", "ships to cross the strait"],
      },
      issos: {
        date: "November 333 BC",
        title: "The king of Persia runs",
        text: "Darius III comes in person. But the battle takes place on a narrow strip between mountain and sea, where his army does not fit. Alexander charges towards him, Darius escapes and leaves his mother, his wife and his children behind.",
        figure: ["37,000", "Macedonians and allies, more or less"],
        doubt:
          "The ancients speak of 250,000 to 600,000 Persians. Modern estimates come down to between 108,000 and 158,000.",
      },
      tiro: {
        date: "January to July 332 BC",
        title: "An island no more",
        text: "The city of Tyre stood on an island and had the best fleet in the area. Alexander builds a stone road out to it. Sand has kept piling up against that work, and today Tyre is joined to the mainland.",
        figure: ["1 km", "of road over the sea"],
        doubt:
          "Ancient sources say that thousands of inhabitants were killed and about 30,000 sold as slaves.",
      },
      egipto: {
        date: "332 to 331 BC",
        title: "A city with his name",
        text: "Egypt gives itself up without a battle. Alexander founds Alexandria between the sea and a lake, and then crosses the desert to the oracle of Siwah. He will found more than twenty cities. This one will be the greatest of them all.",
        figure: ["> 20", "cities founded in all"],
      },
      gaugamela: {
        date: "1 October 331 BC",
        title: "The decisive battle",
        text: "This time Darius chooses a huge plain and has it levelled for his chariots. Alexander stretches his line to one side, the Persians follow, a gap opens in the centre and in he goes. Darius runs again.",
        figure: ["47,000", "against a much larger army"],
        doubt:
          "The exact place and the size of the Persian army are debated: from 50,000 to 250,000 for modern authors, up to 1,000,000 for ancient ones.",
      },
      persepolis: {
        date: "331 to 330 BC",
        title: "The palace burns",
        text: "Babylon and Susa open their gates. In the mountains the Persians hold Alexander back for a month. Then he takes Persepolis, the capital of ceremonies, and spends five months there. The palace ends in flames.",
        doubt: "Some sources call it a calculated revenge. Others, a drunken night.",
      },
      sogdiana: {
        date: "330 to 327 BC",
        title: "The longest war",
        text: "Darius is killed by one of his own, Bessus. In Central Asia there are no more great battles, only ambushes. To take the Sogdian Rock, three hundred volunteers climb it at night with tent pegs. There Alexander marries Roxana.",
        figure: ["300", "climbers; about 30 fell"],
        doubt: "Nobody knows for certain where the Rock was.",
      },
      hidaspes: {
        date: "326 BC",
        title: "This far",
        text: "At the river Hydaspes, king Porus stands his ground with his elephants. He loses, but Alexander leaves him on the throne. A few rivers later, worn out by rain and years, the soldiers refuse to go on. It is the furthest point.",
        figure: ["85 to 200", "war elephants had Porus"],
        doubt: "Some historians do not call it a mutiny, but an unrest that forced him to give in.",
      },
      gedrosia: {
        date: "326 to 324 BC",
        title: "The way back was worse",
        text: "They fight their way down the Indus, and an arrow almost kills Alexander. Then the group splits: some return by sea and others cross the Gedrosian desert with him. Thirst kills more people than many battles.",
        figure: ["60", "days of desert"],
        doubt: "Plutarch says three quarters were lost. Today that is thought to be an exaggeration.",
      },
      babilonia: {
        date: "June 323 BC",
        title: "An empire without an heir",
        text: "Alexander falls ill in Babylon and dies within days, aged 32. His son is not born yet. This is the map of that year: from Greece to the Indus, everything hangs on a man who is no longer there.",
        doubt: "The cause is unknown. Fevers, drink and poison have been proposed.",
      },
      despues: {
        date: "Map of 300 BC",
        title: "Four pieces and one language",
        text: "His generals fight for decades and share out the empire: Seleucus in Asia, Ptolemy in Egypt, Cassander in Macedonia, Lysimachus in Thrace. None of them puts it back together. But Greek stays as the common language of half the known world for centuries.",
      },
    },
  },
  anibal: {
    title: "Hannibal",
    subtitle: "Elephants over the Alps",
    years: "219 to 202 BC",
    lead: "Rome ruled the sea, so Hannibal went by land. He left Hispania, crossed two mountain ranges and won almost every battle for fifteen years. He lost the war.",
    big: [
      ["102,000", "people when he set out, says Polybius"],
      ["26,000", "when he reached Italy"],
      ["15", "years in Italy without being thrown out"],
    ],
    method:
      "The width of the route as far as the Alps follows the figures of Polybius, who said he had read them in an inscription by Hannibal himself. Many historians think the first one is inflated. The background is the map of 300 BC and, at the end, that of 200 BC: the first does not show the Carthaginian conquests in Hispania.",
    stages: {
      sagunto: {
        date: "219 BC",
        title: "The spark",
        text: "Hannibal is 28 and commands the Carthaginian army in Hispania. He attacks Saguntum, a friend of Rome. The city holds out for eight months waiting for help that never comes. When it falls, Rome declares war.",
        figure: ["8", "months of siege"],
      },
      rodano: {
        date: "Summer of 218 BC",
        title: "A shrinking army",
        text: "Rome expects him in Hispania and in Africa. He is already on his way to Italy. Between fighting, garrisons and soldiers sent home, he has little more than half left past the Pyrenees. They cross the Rhône on rafts, elephants included.",
        figure: ["46,000", "people and 37 elephants at the Rhône"],
        doubt: "Other pages give 38 elephants. His figures have been debated for two centuries.",
      },
      alpes: {
        date: "Autumn of 218 BC",
        title: "Which way did he go?",
        text: "Fifteen days of snow, rockfalls and attacks by mountain peoples. Nobody knows which pass it was. The map draws three of the candidates. At the Traversette, churned soil and bacteria from horse dung of that time have been found.",
        figure: ["26,000", "arrive alive: 20,000 on foot and 6,000 on horseback"],
        doubt: "That clue is not proof. Montgenèvre and Mont Cenis have also been proposed.",
      },
      trebia: {
        date: "November and December 218 BC",
        title: "Breakfast before battle",
        text: "The Gauls of the north join him. One freezing morning he provokes the Romans, who cross the river Trebia on an empty stomach with water up to their chests. His men have had breakfast by the fire and rubbed themselves with oil. Another group waits in hiding.",
      },
      trasimeno: {
        date: "21 June 217 BC",
        title: "Ambush in the fog",
        text: "The Roman army marches in line between the lake and the hills, in fog. Behind the hills is the whole army of Hannibal. Many historians see it as one of the largest ambushes in history.",
        figure: ["15,000", "Romans dead out of about 25,000"],
      },
      cannas: {
        date: "2 August 216 BC",
        title: "The embrace",
        text: "Rome gathers the largest army it has ever had. Hannibal puts his weaker soldiers in the centre, in a curve, and asks them to give way little by little. The Romans push and walk into a bag by themselves. See the three steps in the diagram.",
        figure: ["86,000", "Romans against 40,000 or 50,000"],
        doubt:
          "Roman dead: 70,000 according to Polybius, about 48,200 according to Livy. Some modern estimates are far lower, from 10,500 to 16,000.",
      },
      capua: {
        date: "211 BC",
        title: "Hannibal at the gates",
        text: "Several cities change to his side, and Capua is the largest. But Rome no longer accepts battles: it besieges his allies one by one. To save Capua, Hannibal marches up to the walls of Rome. Rome does not take the bait and Capua falls.",
      },
      metauro: {
        date: "207 BC",
        title: "The help that never came",
        text: "His brother Hasdrubal repeats the journey over the Alps with reinforcements. The Romans catch his messengers, join two armies in secret and defeat him by the Metaurus. Livy says Hannibal found out when his brother’s head was thrown into his camp.",
        figure: ["35,000", "men came with Hasdrubal, roughly"],
      },
      zama: {
        date: "October 202 BC",
        title: "Scipio learns the lesson",
        text: "A Roman, Scipio, has taken the war to Africa. Carthage calls Hannibal, who returns after fifteen years. At Zama the Romans open lanes for the elephants to run through, and the Numidian cavalry, now allied with Rome, closes in from behind.",
        figure: ["80", "elephants were not enough"],
        doubt: "Nobody knows exactly where the battle was. The point is one of those proposed.",
      },
      despues: {
        date: "Map of 200 BC",
        title: "Carthage loses the sea",
        text: "Carthage loses Hispania, its fleet and its elephants. It must pay 10,000 talents over 50 years and may keep only 10 warships. Rome leaves Italy and will never shut itself in again. Hannibal will end in exile and take his own life rather than be handed over.",
        figure: ["10,000", "talents of silver in 50 years"],
      },
    },
  },
  escipion: {
    title: "Scipio",
    subtitle: "Beating Hannibal far from Hannibal",
    years: "210 to 202 BC",
    lead: "It is the same war seen from the other side. While Hannibal stays unbeaten in Italy, a very young Roman takes Hispania, the allies and, in the end, Africa away from him.",
    big: [
      ["25", "years old, more or less, when he took command"],
      ["4", "years were enough for him in Hispania"],
      ["1", "battle against Hannibal, and he won it"],
    ],
    method:
      "The main source is Polybius, a friend of Scipio’s family, so he should be read with care. The routes join known places. The background is the map of 300 BC and, from Zama on, that of 200 BC.",
    stages: {
      mando: {
        date: "210 BC",
        title: "The job nobody wanted",
        text: "Scipio’s father and uncle have died fighting in Hispania. He asks for the command there at about 25, without ever having held such a high post. He lands with some 10,000 men as reinforcements.",
        figure: ["10,000", "men as reinforcements"],
      },
      cartagonova: {
        date: "209 BC",
        title: "A door in the lagoon",
        text: "Instead of chasing the three Carthaginian armies, he attacks their base, today’s Cartagena. While everyone watches the main gate, five hundred soldiers cross the lagoon, which is shallow, and climb the wall that nobody guards.",
        figure: ["500", "men through the lagoon"],
        doubt: "Why the water dropped is debated: the tide, the wind or a channel.",
      },
      ilipa: {
        date: "208 to 206 BC",
        title: "Fooling them with routine",
        text: "At Ilipa he lines up the same way for several days, with his best troops in the centre. On the last day, before dawn, he puts them on the sides. The Carthaginians rush out, without breakfast and badly placed. Hispania stops being Carthaginian.",
        figure: ["48,000", "Romans and allies against about 54,500"],
      },
      sicilia: {
        date: "205 to 204 BC",
        title: "An army of volunteers",
        text: "The Senate does not trust an attack on Africa and gives him no new soldiers. Scipio gathers about 7,000 volunteers and trains in Sicily the survivors of Cannae, whom Rome was punishing. In 204 BC he lands near Utica.",
        figure: ["7,000", "volunteers and 30 ships"],
      },
      llanuras: {
        date: "203 BC",
        title: "Fire at night",
        text: "While pretending to negotiate, the Romans burn the enemy camps, made of reeds and wood. Then they win at the Great Plains and capture king Syphax. The horsemen of Numidia, the best in the area, pass to Masinissa, an ally of Rome.",
      },
      zama: {
        date: "October 202 BC",
        title: "Face to face",
        text: "According to Polybius, the two generals talk before the battle and do not agree. The elephants run straight through the lanes Scipio has left. The infantry is stuck, until the cavalry comes back and attacks from behind, as at Cannae, but the other way round.",
        figure: ["20,000", "Carthaginian dead, says Polybius"],
        doubt: "The place is not certain, and the figures are those of the winners.",
      },
      despues: {
        date: "Map of 200 BC",
        title: "The African leaves",
        text: "Rome gives him the name of his victory: Africanus. A few years later his political rivals accuse him of keeping money. He withdraws to Liternum and dies there around 183 BC, at about the same time as Hannibal.",
      },
    },
  },
  cesar: {
    title: "Julius Caesar",
    subtitle: "From Gaul to power",
    years: "58 to 44 BC",
    lead: "In eight years he conquers Gaul. In another four he defeats half of Rome. We know almost all of it from his own books, and he was very good at telling his version.",
    big: [
      ["8", "years of war in Gaul"],
      ["10", "days to build a bridge over the Rhine"],
      ["4", "years of war against other Romans"],
    ],
    method:
      "The main source is Caesar himself, who wrote to look good. His figures for enemies are usually inflated. The routes join the places he names. The background is the map of 100 BC and, at the end, that of 1 BC.",
    stages: {
      bibracte: {
        date: "58 BC",
        title: "Moving house as an excuse",
        text: "The Helvetii leave the Alps and ask to cross Roman land. Caesar, a governor with debts and a hunger for fame, blocks their way, chases them and beats them near Bibracte. That same year he drives out the Germanic king Ariovistus.",
        doubt: "The site of the battle against Ariovistus is unknown. The point is only a guide.",
      },
      belgas: {
        date: "57 to 56 BC",
        title: "From the Belgae to the Atlantic",
        text: "In the north the Nervii almost defeat him by the river Sabis. On the coast the Veneti have taller, stronger ships. The Romans tie sickles to long poles, cut the ropes of their sails and board them.",
        figure: ["220", "Venetic ships, more or less"],
        doubt: "There are several proposals for which river the Sabis was.",
      },
      britania: {
        date: "55 to 54 BC",
        title: "A bridge and an island",
        text: "Caesar raises a wooden bridge over the Rhine, crosses, frightens everyone and takes it down. Then he goes to Britain with two legions and, the next year, with five. He keeps nothing, but in Rome it looks as if he had reached the end of the world.",
        figure: ["10", "days the bridge took"],
      },
      gergovia: {
        date: "Spring of 52 BC",
        title: "Gaul unites",
        text: "A young Arvernian noble, Vercingetorix, brings together peoples who had always fought each other. He burns the fields to leave the Romans without food. Caesar takes Avaricum, where he says 40,000 people died, but at Gergovia he loses.",
        figure: ["40,000", "dead at Avaricum, says Caesar"],
      },
      alesia: {
        date: "September 52 BC",
        title: "The besieger besieged",
        text: "Vercingetorix shuts himself in Alesia. Caesar surrounds the city with a wall and, as an army is coming to rescue it, builds another one facing outwards. The Romans fight in between, on both sides. Vercingetorix surrenders.",
        figure: ["16 and 21 km", "were the lengths of the two walls, roughly"],
        doubt:
          "Caesar speaks of 250,000 Gauls coming to the rescue. Modern estimates give between 50,000 and 100,000.",
      },
      rubicon: {
        date: "January 49 BC",
        title: "A very small river",
        text: "The Senate orders him to leave his army. Crossing the Rubicon in arms, the limit of his province, means war. He crosses it with one legion. Pompey, his old ally, leaves Rome and escapes by sea from Brundisium.",
        doubt: "It is not clear which of today’s streams is the Rubicon.",
      },
      ilerda: {
        date: "Summer of 49 BC",
        title: "First, Hispania",
        text: "Before following Pompey, Caesar goes for his legions in Hispania. Beside Ilerda, today’s Lleida, he leaves them without water or food simply by moving better. They surrender almost without a battle and he lets them go.",
      },
      farsalia: {
        date: "August 48 BC",
        title: "Pompey beaten",
        text: "Caesar crosses to Greece in the middle of winter. At Dyrrhachium he almost loses everything. At Pharsalus, with fewer men, he hides an extra line of soldiers that stops Pompey’s cavalry. Pompey flees to Egypt and is murdered there.",
        figure: ["22,000", "legionaries against 36,000 to 47,000"],
        doubt: "The exact place of the battle is still debated.",
      },
      vini: {
        date: "48 to 47 BC",
        title: "Cleopatra and three words",
        text: "In Alexandria he steps into the quarrel between Cleopatra and her brother, and spends the winter besieged in the palace. Then he beats king Pharnaces so fast at Zela that he sums it up like this: “I came, I saw, I conquered”.",
      },
      munda: {
        date: "46 to 45 BC",
        title: "The last and the hardest",
        text: "Pompey’s supporters remain. He defeats them at Thapsus, in Africa, and then at Munda, in southern Hispania. The ancients tell that at Munda he said that other times he had fought for victory, and that time for his life.",
        doubt: "Nobody knows for certain where Munda was.",
      },
      idus: {
        date: "15 March 44 BC",
        title: "The ides of March",
        text: "Named dictator for life, Caesar is stabbed to death by a group of senators who wanted to save the Republic. They achieve the opposite: more civil wars and an emperor, his heir Augustus. Compare the two maps.",
      },
    },
  },
  mexico: {
    title: "Mexico",
    subtitle: "The fall of Tenochtitlan",
    years: "1519 to 1521",
    lead: "A few hundred Spaniards did not defeat an empire alone. They did it with tens of thousands of indigenous allies, enemies of the Mexica, and with a disease that nobody there had ever seen.",
    big: [
      ["630", "men, more or less, left Cuba"],
      ["50,000", "indigenous allies, at the very least, in the siege"],
      ["80", "days, roughly, was the length of the last siege"],
    ],
    method:
      "There are accounts by the conquerors and others gathered later in Nahuatl. They disagree on many things. Figures for the dead vary enormously. The background is the map of 1500 and, at the end, that of 1530.",
    stages: {
      costa: {
        date: "February and March 1519",
        title: "Leaving without permission",
        text: "Hernán Cortés sails from Cuba with 11 ships, although the governor has changed his mind. At Potonchán, after a fight, he is given twenty women. One speaks Maya and Nahuatl. She is Malinche, and without her words nothing that follows makes sense.",
        figure: ["11", "ships"],
      },
      veracruz: {
        date: "April to August 1519",
        title: "The first allies",
        text: "On the coast Cortés receives Moctezuma’s envoys, who bring gifts and ask him to go no further. In Cempoala the Totonacs complain about the tribute the Mexica demand. Cortés understands that the empire has many enemies inside.",
      },
      tlaxcala: {
        date: "September and October 1519",
        title: "Rivals, then friends",
        text: "Tlaxcala, which the Mexica had never mastered, fights the newcomers for several days. Then it changes its mind and joins them. It will be the decisive alliance. In Cholula, Spaniards and Tlaxcalans kill thousands of people.",
        figure: ["3,000", "dead in Cholula, says Cortés"],
        doubt: "Whether it was a discovered ambush or a planned attack depends on who tells it.",
      },
      encuentro: {
        date: "8 November 1519",
        title: "A city on a lake",
        text: "Along a straight causeway they enter Tenochtitlan, one of the largest cities in the world. Moctezuma welcomes and lodges them. Within days, the guests are holding their host prisoner.",
        doubt: "What Moctezuma said that day is only known from versions with an axe to grind.",
      },
      noche: {
        date: "June and July 1520",
        title: "Escape over the water",
        text: "Cortés goes out to stop Narváez, who was sent to arrest him. While he is away, his men kill unarmed people in the middle of a festival. The city rises and Moctezuma dies. On the night of 30 June the Spaniards escape along the causeway with huge losses.",
        figure: ["400 to 1,000", "Spaniards dead, depending on the source"],
        doubt: "Thousands of Tlaxcalans died too. Who killed Moctezuma is debated.",
      },
      viruela: {
        date: "Autumn of 1520",
        title: "The invisible enemy",
        text: "Smallpox arrives with the ships. In Tenochtitlan it lasts about sixty days and kills the new ruler, Cuitláhuac. Almost nobody has any defences. Meanwhile, in Tlaxcala, the parts of a fleet for the lake are being built out of sight.",
        figure: ["60", "days of epidemic in the city"],
        doubt: "There are no reliable figures for how many people died.",
      },
      asedio: {
        date: "26 May to 13 August 1521",
        title: "Thirteen ships on a lake",
        text: "Thirteen brigantines, put together in Texcoco, close the lake. The besiegers cut the fresh water and advance house by house. The Mexica, with Cuauhtémoc, resist until 13 August. The city is left in ruins.",
        figure: ["13", "brigantines"],
        doubt: "Estimates of Mexica dead run from 100,000 to 240,000.",
      },
      despues: {
        date: "Map of 1530",
        title: "New Spain",
        text: "Mexico City rises over the ruins. The map changes its name in nine years, but not all at once: Tlaxcala keeps privileges for its alliance, Nahuatl goes on being written, and many regions will take decades or centuries to be mastered.",
      },
    },
  },
  peru: {
    title: "Peru",
    subtitle: "An afternoon in Cajamarca",
    years: "1528 to 1572",
    lead: "The Inca empire had just come out of a war between two brothers when 168 Spaniards arrived. They captured the winner in one afternoon. Mastering the country took them forty more years.",
    big: [
      ["168", "Spaniards in Cajamarca"],
      ["62", "of them on horseback"],
      ["40", "years Vilcabamba held out, more or less"],
    ],
    method:
      "Almost all the accounts of the time are by Spaniards. Those that gather the Inca voice were written decades later. The route follows the known stretches of the Inca road, simplified. The background is the map of 1530 and, at the end, that of 1600.",
    stages: {
      gallo: {
        date: "Around 1528",
        title: "Thirteen on an island",
        text: "Hunger, mosquitoes and mangroves: Pizarro’s first journeys are a disaster. On Gallo Island, the chronicle says, he draws a line in the sand and asks whoever wants to go on to cross it. Thirteen do. Soon after they see Tumbes, and discover that the empire exists.",
        figure: ["13", "stayed with him"],
        doubt: "The scene of the line may have been embellished over the years.",
      },
      guerra: {
        date: "Around 1529 to 1532",
        title: "Two brothers, one throne",
        text: "The Inca Huayna Capac and his heir die, perhaps in an epidemic from outside. His sons clash: Huáscar from Cusco and Atahualpa from Quito. Atahualpa wins. He is celebrating in Cajamarca when he is told that some strangers are coming.",
        doubt: "Whether that epidemic was smallpox is debated.",
      },
      cajamarca: {
        date: "16 November 1532",
        title: "The ambush",
        text: "Pizarro climbs the Andes with 168 men. Atahualpa has a huge army nearby and does not fear them: he enters the square with thousands of companions almost unarmed. A friar offers him a book. The cannons sound and the horses come out.",
        figure: ["168", "against an army of about 80,000 camped nearby"],
        doubt: "Some 2,000 to 3,000 people of the Inca’s retinue are thought to have died.",
      },
      rescate: {
        date: "Until the middle of 1533",
        title: "A room full of gold",
        text: "Atahualpa offers to fill a room with gold, and twice over with silver. For months, loads arrive from the whole empire. The Spaniards melt almost everything into bars, share it out and, even so, sentence him to death.",
        figure: ["7 × 5 m", "was the size of the room, roughly"],
        doubt: "Two dates are given for the execution: late July or 29 August 1533.",
      },
      cuzco: {
        date: "15 November 1533",
        title: "Along the Inca road",
        text: "The Spaniards advance over the best road network in the Americas, built by their rivals. Many peoples subdued by the Inca, and Huáscar’s supporters, help them. In Cusco they are received almost as liberators. It does not last.",
      },
      manco: {
        date: "May 1536 to March 1537",
        title: "The Inca who rebelled",
        text: "Manco Inca, crowned by Pizarro, escapes and surrounds Cusco with an immense army. Inside there are 190 Spaniards and thousands of indigenous allies. The fight for the fortress of Sacsayhuamán decides the siege. They hold out for ten months.",
        figure: ["190", "Spaniards, with thousands of indigenous allies"],
        doubt: "Manco’s army is estimated at between 40,000 and 200,000 people.",
      },
      vilcabamba: {
        date: "1537 to 1572",
        title: "The last Inca kingdom",
        text: "Manco withdraws to the mountain forest and founds a kingdom of his own in Vilcabamba. He reigns there and, after him, three of his sons. In 1572 the Spaniards take it, and in Cusco they execute the last Inca, Túpac Amaru.",
        doubt: "The route and some places in Vilcabamba are approximate.",
      },
      despues: {
        date: "Map of 1600",
        title: "The capital moves to the coast",
        text: "Cusco was in the middle of the Andes. Lima, founded in 1535, looks at the sea and the ships. The viceroyalty of Peru covers almost all of Spanish South America, at least on paper: the map paints land that nobody in Lima controlled.",
      },
    },
  },
  lepanto: {
    title: "Lepanto",
    subtitle: "Two fleets in a gulf",
    years: "1571",
    lead: "It is not a long journey, it is a collision. More than four hundred galleys meet at the mouth of a Greek gulf. In a few hours the largest battle of oared ships of its age is decided.",
    big: [
      ["206", "Christian galleys and 6 galleasses"],
      ["211", "Ottoman galleys and 63 smaller ones"],
      ["7 Oct", "1571, almost all in one afternoon"],
    ],
    method:
      "The routes of the fleets are schematic. Losses vary a lot from one source to another. The coast has changed: river mud has filled in part of the place where they fought. The background is the map of 1600, the closest to the date.",
    stages: {
      chipre: {
        date: "1 August 1571",
        title: "The island that started it all",
        text: "The Ottomans invade Cyprus, which belonged to Venice. Famagusta resists for almost a year and falls on 1 August. It had been agreed to spare the defenders, but their commander, Bragadin, is tortured to death. The news takes weeks to arrive.",
      },
      mesina: {
        date: "August and September 1571",
        title: "An alliance of rivals",
        text: "Pope Pius V manages to join Spain, Venice and other states that do not trust each other. The squadrons gather at Messina. The commander is John of Austria, half-brother of king Philip II, aged 24.",
        figure: ["70,000", "people on board: 30,000 soldiers and 40,000 rowers and sailors"],
      },
      encuentro: {
        date: "16 September to 6 October 1571",
        title: "Looking for each other blindly",
        text: "The League crosses to Corfu and goes down south. The Ottoman fleet waits in the port of Lepanto. Each side believes the other is smaller. In Cephalonia the Christians learn what happened at Famagusta.",
        doubt: "The exact courses are not known. The line joins the places that are certain.",
      },
      batalla: {
        date: "7 October 1571",
        title: "The afternoon of the oars",
        text: "Six galleasses go first, huge and full of cannon, and break the Ottoman order. Around noon the wind changes. In the centre the two flagships collide and the fight goes from deck to deck. Miguel de Cervantes receives three wounds.",
        figure: ["117", "Ottoman galleys captured"],
        doubt:
          "Dead: between 7,500 and 10,000 of the League, and from 20,000 to 40,000 Ottomans, depending on the source.",
      },
      despues: {
        date: "Map of 1600",
        title: "Win the battle, lose the island",
        text: "In about six months the sultan has another fleet of more than 150 galleys. In 1573 Venice signs peace on its own and gives up Cyprus. The map hardly moves. Historians still argue whether Lepanto stopped the Ottomans or only cost them their best sailors.",
        figure: ["6", "months to rebuild the fleet"],
      },
    },
  },
  flandes: {
    title: "Flanders",
    subtitle: "Eighty years and one road",
    years: "1566 to 1648",
    lead: "It was not a campaign, it was a war of three generations. Spain sent soldiers on foot across half of Europe to keep some provinces that ended up as a new country.",
    big: [
      ["1,000 km", "was the length of the Spanish Road"],
      ["123,000", "soldiers went by land between 1567 and 1620"],
      ["80", "years of war, with a truce of 12"],
    ],
    method:
      "The Spanish Road was not a highway but a chain of friendly territories that changed with each war. The line joins its main stages. The background uses the maps of 1530, 1600 and 1650. Nothing is drawn between one and the next.",
    stages: {
      iconoclasia: {
        date: "August 1566",
        title: "A storm of images",
        text: "In a chapel in Steenvoorde some Protestants smash the statues of the saints. Within weeks the wave reaches Antwerp and the north. There is hunger, there are taxes and religious persecution. Philip II decides to send an army.",
      },
      camino: {
        date: "June to August 1567",
        title: "The Spanish Road",
        text: "The sea belongs to the English, the French and pirates, so the duke of Alba walks. He leaves northern Italy with about 10,000 men. Maps, food and lodging are prepared in advance, stage by stage. The best time, in 1578, was 32 days.",
        figure: ["56", "days it took Alba"],
      },
      brielle: {
        date: "1 April 1572",
        title: "The sea beggars",
        text: "The rebels, who were called beggars, live on ships. Thrown out of England, they try their luck at Brielle and find it without soldiers. In a few months many cities join William of Orange. Haarlem resists for seven months before falling.",
        figure: ["7", "months Haarlem resisted"],
      },
      leiden: {
        date: "3 October 1574",
        title: "Sailing over the fields",
        text: "Leiden is starving. The rebels break their own dykes, flood the meadows and wait for the water to rise. At last, flat boats row up to the city with bread and herring. Every 3 October they still celebrate it.",
      },
      amberes: {
        date: "4 November 1576",
        title: "An army without wages",
        text: "The king has declared himself bankrupt and the soldiers have gone unpaid for a long time. They pay themselves: for three days they plunder Antwerp, the richest city of the north. Four days later almost all the provinces unite against them.",
        figure: ["7,000", "dead at the very least"],
        doubt: "An English witness spoke of 17,000. The exact figure is not known.",
      },
      utrecht: {
        date: "1579 to 1581",
        title: "Dismissing a king",
        text: "The northern provinces unite at Utrecht. Two years later they sign something very rare for their time: they declare that a king who mistreats his people is no longer their king. The southern ones return to obeying Philip II.",
      },
      farnesio: {
        date: "July 1584 to August 1585",
        title: "A bridge against Antwerp",
        text: "Alexander Farnese closes the river Scheldt with a fortified bridge more than 700 metres long. The besieged launch ships full of gunpowder at it, and one kills about 800 men. It is not enough. Antwerp surrenders, and many people leave for Amsterdam.",
        figure: ["60,000", "people leave Antwerp, which had about 100,000"],
      },
      breda: {
        date: "1601 to 1625",
        title: "The lances of Breda",
        text: "The war gets stuck in hugely expensive sieges. Ostend holds out for three years. There is a truce from 1609 to 1621. In 1625 Ambrogio Spinola takes Breda, and Velázquez paints the handing over of the keys. Twelve years later Breda changes hands again.",
        figure: ["3", "years the siege of Ostend lasted"],
      },
      despues: {
        date: "Map of 1650",
        title: "A country where there was a province",
        text: "In 1648, at Münster, Spain recognises the United Provinces. The south stays Spanish. Compare the maps: the line left between the two armies looks a lot like today’s border between the Netherlands and Belgium.",
      },
    },
  },
  destino: {
    title: "Manifest Destiny",
    subtitle: "From one ocean to the other",
    years: "1783 to 1869",
    lead: "Here it is a border that advances. In less than a century, thirteen states by the Atlantic reach the Pacific: buying, bargaining, fighting and driving out those who already lived there.",
    big: [
      ["13", "states in 1783"],
      ["42%", "of the Mexico of the time, not counting Texas, ceded in 1848"],
      ["1845", "the year somebody wrote “manifest destiny”"],
    ],
    method:
      "Each stage uses the map of the United States for that year or the closest one. Gold marks what has just been added. The maps follow the law of the United States: they do not draw the indigenous nations that lived on those lands, nor Mexico or Canada.",
    stages: {
      trece: {
        date: "1783",
        title: "A country up to the Mississippi",
        text: "Peace with Britain gives the thirteen states land as far as the river Mississippi. On the other side Spain rules. Almost everything between the Appalachian mountains and the river is the land of indigenous nations, whom nobody consults.",
      },
      luisiana: {
        date: "20 December 1803",
        title: "Half a country, by post",
        text: "Jefferson wanted to buy New Orleans. Napoleon, short of money and with no army in America, offers him all the rest. The territory doubles. In gold, the purchase.",
        figure: ["$15 million", "for about 2,140,000 km²"],
        doubt:
          "France hardly controlled those lands. What it sold was, above all, the right to be the first to bargain with the nations that lived there, or to conquer them.",
      },
      clark: {
        date: "1804 to 1806",
        title: "Going to see what we bought",
        text: "Lewis and Clark go up the Missouri, cross the Rockies and reach the Pacific. Sacagawea, a young Shoshone woman, travels with them carrying her baby and helps them to be understood. They return with maps, animals and the certainty that there is no easy way by water.",
      },
      florida: {
        date: "22 February 1821",
        title: "Spain withdraws",
        text: "After several invasions by Andrew Jackson, Spain hands over Florida. The same treaty draws, for the first time, a border as far as the Pacific between the United States and New Spain, which that very year will become independent Mexico.",
      },
      lagrimas: {
        date: "1838 to 1839",
        title: "The Trail of Tears",
        text: "A law of 1830 allows the peoples of the southeast to be expelled. The Cherokee have schools, a newspaper and a constitution, and they win in the Supreme Court. It makes no difference: the army takes them out of their homes. Some 1,600 km to Indian Territory, many on foot.",
        figure: ["60,000", "people of several nations, displaced"],
        doubt: "Among the Cherokee about 4,000 died. In all, between 13,200 and 16,700.",
      },
      texas: {
        date: "1836 to 1845",
        title: "The phrase is born",
        text: "The settlers of Texas break away from Mexico in 1836. Nine years later Texas joins the Union. That summer a magazine writes that it is “our manifest destiny” to spread over the continent. It is a slogan, not a plan, but it sticks.",
        doubt: "It is credited to John O’Sullivan. Others think Jane Cazneau wrote it.",
      },
      oregon: {
        date: "1846",
        title: "Wagons to the west",
        text: "Britain and the United States share out Oregon along the 49 degree parallel. By then families are already on their way from Missouri. What kills most is not attacks, but cholera.",
        figure: ["400,000", "people used the trail and its branches"],
      },
      mexico: {
        date: "1846 to 1848",
        title: "One war and half a country",
        text: "United States troops land at Veracruz and take Mexico City. In the treaty, Mexico gives up what are now California, Nevada, Utah, almost all of Arizona and more. A few days before signing, somebody finds gold in California.",
        figure: ["1,370,000 km²", "ceded in exchange for $15 million"],
        doubt: "The line to the capital is schematic. There were other armies in the north.",
      },
      mesilla: {
        date: "1854",
        title: "The last piece of the south",
        text: "The United States buys a strip of desert from Mexico for a future railway. That same year the territories of Kansas and Nebraska are born, and it is decided that their settlers will vote on whether to allow slavery. Blood will be shed: it is a rehearsal for the civil war.",
      },
      alaska: {
        date: "18 October 1867",
        title: "A very cheap icebox",
        text: "Russia needs money and fears losing Alaska to Britain. It sells it to the United States. Some newspapers laugh at the purchase. Later gold and oil will appear. Nobody consults the peoples who lived there either.",
        figure: ["$7.2 million", "for 1,518,800 km²"],
      },
      despues: {
        date: "10 May 1869",
        title: "A golden spike",
        text: "Two lines meet at Promontory, Utah. What used to take months now takes days. Chinese workers built much of the western line. For the peoples of the Plains, the train brings more settlers and the end of the bison.",
        figure: ["3,075 km", "of track between Council Bluffs and San Francisco Bay"],
      },
    },
  },
  napoleon: {
    title: "Napoleon",
    subtitle: "Twenty years of Europe at war",
    years: "1796 to 1815",
    lead: "A Corsican general aged twenty-six goes down to Italy with a badly dressed army. Twenty years later half of Europe has changed its laws, its kings and its borders, and he is on an island in the Atlantic.",
    big: [
      ["35", "years old when he crowned himself emperor"],
      ["600,000", "people, at the very least, entered Russia with him"],
      ["2", "times he lost the throne"],
    ],
    method:
      "The main campaigns are shown, not all of them. The routes are those of the bulk of the army, simplified. The background uses the maps of 1800 and 1815. Orbe has none for 1812, when the empire was at its largest, so it does not make one up.",
    stages: {
      italia: {
        date: "1796 to 1797",
        title: "Italy makes him famous",
        text: "He moves faster than the Austrians and beats them piece by piece: Montenotte, Arcole, Rivoli. He writes his own bulletins, in which he always looks good. He signs peace almost without asking Paris.",
      },
      egipto: {
        date: "1798 to 1799",
        title: "Soldiers and scholars",
        text: "He takes an army to Egypt, and scientists too, to cut the English road to India. He wins beside the Pyramids, but Nelson sinks his fleet days later. He is trapped. An officer finds the Rosetta Stone.",
        figure: ["38,000", "people, more or less, on about 300 ships"],
      },
      marengo: {
        date: "14 June 1800",
        title: "The Alps, once more",
        text: "He goes back to France, seizes power and crosses the Alps in the snow, on a mule and not on the white horse of the painting. At Marengo he is losing until Desaix arrives with reinforcements and dies in the attack that brings victory.",
        figure: ["24,000", "French against about 30,000 Austrians"],
      },
      trafalgar: {
        date: "21 October 1805",
        title: "The sea belongs to someone else",
        text: "He is emperor now and wants to invade England. The French and Spanish fleet leaves Cádiz, and Nelson cuts it in two off Cape Trafalgar. Nelson dies, but Napoleon will not contest the sea again. He will try to choke England by banning trade with it.",
      },
      austerlitz: {
        date: "2 December 1805",
        title: "Pretending to be weak",
        text: "The army that was going to invade England crosses Europe in weeks. At Austerlitz he leaves his right side weak to tempt the Russians and Austrians. When they come down from the hill to attack it, he goes up and cuts them in two.",
        figure: ["72,000", "French against about 85,000 allies"],
      },
      tilsit: {
        date: "1806 to 1807",
        title: "Peace on a raft",
        text: "Prussia falls in a month after Jena and Auerstedt. Russia loses at Friedland. Napoleon and tsar Alexander meet on a raft in the middle of the river Neman and share out influence over Europe. He will never have more power.",
        figure: ["140,000", "Prussian prisoners in one month"],
      },
      espana: {
        date: "1808",
        title: "The Spanish ulcer",
        text: "He puts his brother Joseph on the throne of Spain and the country rebels. At Bailén a whole French army surrenders. Napoleon comes in person and takes Madrid, but soon leaves. The guerrilla war never ends.",
      },
      wagram: {
        date: "5 and 6 July 1809",
        title: "Winning, but only just",
        text: "Austria tries again. Some 300,000 people and hundreds of cannon meet at Wagram. He wins, but without tricks: by cannon fire and with a great many losses. The other armies have learnt to fight like him.",
        figure: ["37,000 to 39,000", "losses on each side"],
      },
      rusia: {
        date: "1812",
        title: "To Moscow",
        text: "The tsar goes back to trading with England and Napoleon invades. He enters Moscow on 14 September, the city burns and nobody surrenders. The retreat destroys his army. This campaign deserves a closer look.",
      },
      leipzig: {
        date: "October 1813 to April 1814",
        title: "All against one",
        text: "Russia, Prussia, Austria and Sweden close in on him at Leipzig for four days. From the south, Wellington comes out of Spain. Paris falls in March. Napoleon abdicates and is sent to Elba, an island with about 12,000 inhabitants, as its sovereign.",
        figure: ["191,000", "against more than 300,000 at Leipzig"],
      },
      waterloo: {
        date: "March to June 1815",
        title: "A hundred days more",
        text: "He escapes from Elba with about a thousand men. The soldiers sent to stop him come over to his side. At Waterloo he attacks Wellington in the mud and almost breaks his line, until Blücher’s Prussians arrive.",
        figure: ["72,000", "French against 118,000 allies, more or less"],
      },
      despues: {
        date: "Map of 1815",
        title: "What was left",
        text: "The winners redraw Europe in Vienna so that France does not grow again. He dies on Saint Helena in 1821. But not everything goes back: his civil laws live on in many countries, and the Holy Roman Empire, a thousand years old, no longer exists.",
      },
    },
  },
  rusia: {
    title: "Russia, 1812",
    subtitle: "The army that melted away",
    years: "June to December 1812",
    lead: "The width of the line is the number of people still marching. One colour is the way in. The other, the way back. A French engineer, Charles Minard, drew it like this in 1869, and it is still held up as an example.",
    big: [
      ["422,000", "cross the Neman"],
      ["100,000", "reach Moscow"],
      ["10,000", "cross it back"],
    ],
    method:
      "The figures and points are those of Minard’s chart, turned into data by Leland Wilkinson and published in the HistData package. Minard simplified: he merged army corps and left out later reinforcements. Other sources give more than 600,000 in all. The background is the map of 1815.",
    stages: {
      niemen: {
        date: "24 June 1812",
        title: "A river of people",
        text: "Half a continent crosses the Neman: French, Poles, Germans, Italians, Spaniards. Napoleon wants a quick battle. The Russians withdraw and burn what they leave. Heat, hunger and typhus begin to empty the ranks before the first big fight.",
        figure: ["422,000", "on Minard’s line"],
      },
      smolensk: {
        date: "August 1812",
        title: "Two months, two thirds fewer",
        text: "By Vitebsk more than half are already missing: some stay behind to guard the road, others fall ill or desert. At Smolensk the Russians fight for two days, set the city on fire and leave again. It has not snowed yet.",
        figure: ["145,000", "remain in the main column"],
        doubt: "Part of the drop is troops sent off to the north, not deaths.",
      },
      borodino: {
        date: "7 September 1812",
        title: "The bloodiest day",
        text: "At the gates of Moscow, general Kutuzov finally stands and fights. Twelve hours of cannon and head-on charges. Napoleon keeps the field, not the victory he was after: the Russian army withdraws in one piece.",
        figure: ["70,000", "casualties in one day, at the very least, on both sides together"],
        doubt: "Casualty figures vary a lot from one author to another.",
      },
      moscu: {
        date: "14 September to 19 October 1812",
        title: "A capital with nobody in it",
        text: "He enters an almost empty city, and that night it begins to burn. For five weeks he waits for a letter from the tsar that never comes. When he decides to leave, winter is just round the corner.",
        figure: ["35", "days waiting"],
        doubt: "Who lit the fire is still debated. Many point to the Russian governor.",
      },
      retirada: {
        date: "19 October to mid-November 1812",
        title: "Along the road already eaten",
        text: "He wants to return by the south, where there is food. At Maloyaroslavets the Russians bar the way, and he has to use the same ravaged road he came by. The cold arrives, and horses without winter shoes fall on the ice.",
        figure: ["−26 °C", "in mid-November, according to Minard"],
      },
      berezina: {
        date: "Late November 1812",
        title: "Two bridges in the ice",
        text: "The river Berezina is not fully frozen and the bridge has burnt. The bridge builders put up two in the icy water, and hardly any of them survive. Many of those who can still fight get across. Thousands of stragglers are left on the other bank.",
        figure: ["28,000", "of the 50,000 who gather here come out on the other side, in the chart"],
        doubt: "In French, “une bérézina” still means a disaster.",
      },
      despues: {
        date: "December 1812",
        title: "Those who were left",
        text: "Napoleon hurries ahead to Paris by sledge. The remains cross the Neman in mid-December. Prussia and Austria take note and change sides. Look at the two lines together: at the same point, the way in is more than forty times wider than the way back.",
        figure: ["1 in 42", "comes back, by Minard’s numbers"],
      },
    },
  },
}
