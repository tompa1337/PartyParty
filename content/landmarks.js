// Platserna i Skissen. Bilderna ligger i landmark-art.js under samma id.
const art = require('./landmark-art');

const places = [
  { id: 'eiffel', name: 'Eiffeltornet', place: 'Paris, Frankrike', lat: 48.8584, lon: 2.2945, fact: 'Tornet byggdes till världsutställningen 1889 och skulle egentligen rivas efter 20 år.' },
  { id: 'giza', name: 'Pyramiderna i Giza', place: 'Kairo, Egypten', lat: 29.9792, lon: 31.1342, fact: 'Den stora pyramiden var världens högsta byggnad i nästan 4 000 år.' },
  { id: 'sydney', name: 'Sydneyoperan', place: 'Sydney, Australien', lat: -33.8568, lon: 151.2153, fact: 'Taket består av över en miljon vita och gräddfärgade kakelplattor från Sverige.' },
  { id: 'bigben', name: 'Big Ben', place: 'London, Storbritannien', lat: 51.5007, lon: -0.1246, fact: 'Big Ben är egentligen namnet på den stora klockan inne i tornet, inte på tornet.' },
  { id: 'pisa', name: 'Lutande tornet i Pisa', place: 'Pisa, Italien', lat: 43.723, lon: 10.3966, fact: 'Tornet började luta redan under bygget på 1170-talet, eftersom marken var för mjuk.' },
  { id: 'liberty', name: 'Frihetsgudinnan', place: 'New York, USA', lat: 40.6892, lon: -74.0445, fact: 'Statyn var en gåva från Frankrike och invigdes 1886.' },
  { id: 'taj', name: 'Taj Mahal', place: 'Agra, Indien', lat: 27.1751, lon: 78.0421, fact: 'Mausoleet byggdes av stormogulen Shah Jahan till minne av hans fru Mumtaz Mahal.' },
  { id: 'goldengate', name: 'Golden Gate-bron', place: 'San Francisco, USA', lat: 37.8199, lon: -122.4783, fact: 'När bron öppnade 1937 var den världens längsta hängbro.' },
  { id: 'colosseum', name: 'Colosseum', place: 'Rom, Italien', lat: 41.8902, lon: 12.4922, fact: 'Arenan rymde runt 50 000 åskådare som såg gladiatorspel här i flera hundra år.' },
  { id: 'cristo', name: 'Kristusstatyn', place: 'Rio de Janeiro, Brasilien', lat: -22.9519, lon: -43.2105, fact: 'Statyn är 30 meter hög och står på berget Corcovado, 700 meter över staden.' },
  { id: 'towerbridge', name: 'Tower Bridge', place: 'London, Storbritannien', lat: 51.5055, lon: -0.0754, fact: 'Brons mitt kan fällas upp så att höga fartyg kommer förbi. Den öppnade 1894.' },
  { id: 'brandenburg', name: 'Brandenburger Tor', place: 'Berlin, Tyskland', lat: 52.5163, lon: 13.3777, fact: 'Porten låg precis vid Berlinmuren och blev en symbol för när Tyskland enades igen 1990.' },
  { id: 'atomium', name: 'Atomium', place: 'Bryssel, Belgien', lat: 50.8949, lon: 4.3415, fact: 'Byggdes till världsutställningen 1958 och föreställer en järnkristall förstorad 165 miljarder gånger.' },
  { id: 'burj', name: 'Burj Khalifa', place: 'Dubai, Förenade Arabemiraten', lat: 25.1972, lon: 55.2744, fact: 'Världens högsta byggnad, 828 meter. Den är högre än två Empire State Building på varandra.' },
  { id: 'petronas', name: 'Petronastornen', place: 'Kuala Lumpur, Malaysia', lat: 3.1579, lon: 101.7116, fact: 'Tvillingtornen var världens högsta byggnader 1998–2004 och binds ihop av en gångbro högt upp.' },
  { id: 'spaceneedle', name: 'Space Needle', place: 'Seattle, USA', lat: 47.6205, lon: -122.3493, fact: 'Tornet byggdes till världsutställningen 1962 och har en restaurang högst upp.' },
  { id: 'stonehenge', name: 'Stonehenge', place: 'Wiltshire, England', lat: 51.1789, lon: -1.8262, fact: 'Stencirkeln restes för omkring 4 500 år sedan, och ingen vet säkert varför.' },
  { id: 'moai', name: 'Moaistatyerna', place: 'Påskön, Chile', lat: -27.1258, lon: -109.2767, fact: 'Det finns nästan 1 000 sådana stenstatyer på den lilla ön mitt i Stilla havet.' },
  { id: 'fuji', name: 'Fuji', place: 'Honshu, Japan', lat: 35.3606, lon: 138.7274, fact: 'Fuji är en vulkan på 3 776 meter. Senaste utbrottet var 1707.' },
  { id: 'kinesiskamuren', name: 'Kinesiska muren', place: 'Kina', lat: 40.4319, lon: 116.5704, fact: 'Muren är tusentals kilometer lång, men det är en myt att den syns från rymden med blotta ögat.' },
  { id: 'triumfbagen', name: 'Triumfbågen', place: 'Paris, Frankrike', lat: 48.8738, lon: 2.295, fact: 'Napoleon beställde bågen 1806. Under den ligger den okände soldatens grav.' },
  { id: 'vasilij', name: 'Vasilijkatedralen', place: 'Moskva, Ryssland', lat: 55.7525, lon: 37.6231, fact: 'Katedralen med de färgglada lökkupolerna byggdes på 1500-talet vid Röda torget.' },
  { id: 'empirestate', name: 'Empire State Building', place: 'New York, USA', lat: 40.7484, lon: -73.9857, fact: 'Skyskrapan byggdes på bara drygt ett år och stod klar 1931.' },
  { id: 'rushmore', name: 'Mount Rushmore', place: 'South Dakota, USA', lat: 43.8791, lon: -103.4591, fact: 'Fyra presidenter är huggna i berget: Washington, Jefferson, Roosevelt och Lincoln. Varje ansikte är runt 18 meter högt.' },
  { id: 'louvren', name: 'Louvren', place: 'Paris, Frankrike', lat: 48.8606, lon: 2.3376, fact: 'Glaspyramiden byggdes 1989 som ny entré till världens mest besökta konstmuseum, där Mona Lisa hänger.' },
  { id: 'hollywood', name: 'Hollywoodskylten', place: 'Los Angeles, USA', lat: 34.1341, lon: -118.3215, fact: 'Skylten sattes upp 1923 som reklam för ett bostadsområde och stod först på HOLLYWOODLAND.' },
  { id: 'chichenitza', name: 'Chichén Itzá', place: 'Yucatán, Mexiko', lat: 20.6843, lon: -88.5678, fact: 'Vid vår- och höstdagjämning ser skuggorna ut som en orm som kryper nerför trappan.' },
  { id: 'parthenon', name: 'Parthenon', place: 'Aten, Grekland', lat: 37.9715, lon: 23.7267, fact: 'Templet byggdes åt gudinnan Athena på Akropolis för nästan 2 500 år sedan.' },
  { id: 'marinabay', name: 'Marina Bay Sands', place: 'Singapore', lat: 1.2834, lon: 103.8607, fact: 'Tre hotelltorn bär upp ett "skepp" 200 meter upp med en pool som ser ut att sluta i tomma luften.' },
  { id: 'burjalarab', name: 'Burj Al Arab', place: 'Dubai, Förenade Arabemiraten', lat: 25.1412, lon: 55.1853, fact: 'Hotellet står på en egen konstgjord ö och är byggt för att se ut som ett segel.' },
];

module.exports = places.map((p) => ({ ...p, ...art[p.id] }));
