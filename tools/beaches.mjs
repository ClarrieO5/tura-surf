// Makes public/beaches.js: well-known surf beaches, with the way each one faces set by hand.
// Shelter and the offshore point come from the coastline. Run: node tools/beaches.mjs
import fs from 'node:fs';
import { placeFacing, readCoast } from '../public/coast.js';
/* name | area | latitude | longitude | direction it looks out to (0 north, 90 east, 180 south, 270 west) | * = shown as a popular pick */
const LIST = `
NSW
Duranbah|Tweed Heads|-28.168|153.554|75
Kingscliff|Tweed Coast|-28.258|153.580|85
Cabarita|Tweed Coast|-28.331|153.572|75
Brunswick Heads|Byron Shire|-28.540|153.557|85
Byron Bay|Main Beach|-28.641|153.613|15|*
The Pass|Byron Bay|-28.636|153.626|0
Wategos|Byron Bay|-28.635|153.632|10
Tallow Beach|Byron Bay|-28.665|153.625|115
Lennox Head|Ballina|-28.794|153.595|85|*
Lighthouse Beach|Ballina|-28.868|153.594|105
Evans Head|Richmond Valley|-29.118|153.438|85
Yamba|Clarence Coast|-29.436|153.366|95
Angourie|Clarence Coast|-29.480|153.363|85
Woolgoolga|Coffs Coast|-30.110|153.203|80
Park Beach|Coffs Harbour|-30.297|153.142|85
Sawtell|Coffs Coast|-30.370|153.103|100
Nambucca Heads|Nambucca Valley|-30.645|153.018|95
Crescent Head|Macleay Coast|-31.186|152.977|70|*
Port Macquarie|Town Beach|-31.430|152.917|75
Lighthouse Beach|Port Macquarie|-31.490|152.930|110
Old Bar|Mid North Coast|-31.970|152.590|105
One Mile Beach|Forster|-32.193|152.540|95
Boomerang Beach|Pacific Palms|-32.340|152.540|105
One Mile Beach|Port Stephens|-32.780|152.120|130
Nobbys|Newcastle|-32.924|151.795|125
Newcastle Beach|Newcastle|-32.930|151.787|125|*
Bar Beach|Newcastle|-32.942|151.768|130
Merewether|Newcastle|-32.950|151.757|130
Redhead|Lake Macquarie|-33.015|151.717|115
Caves Beach|Lake Macquarie|-33.108|151.645|115
Soldiers Beach|Central Coast|-33.285|151.562|95
Terrigal|Central Coast|-33.446|151.445|80
Avoca|Central Coast|-33.466|151.437|115|*
MacMasters|Central Coast|-33.496|151.423|135
Palm Beach|Sydney|-33.597|151.327|95
Avalon|Sydney|-33.636|151.332|100
Newport|Sydney|-33.655|151.323|110
Mona Vale|Sydney|-33.681|151.312|105
Narrabeen|Sydney|-33.706|151.304|95|*
Dee Why|Sydney|-33.753|151.298|105
Curl Curl|Sydney|-33.768|151.295|110
Freshwater|Sydney|-33.781|151.291|125
Manly|Sydney|-33.796|151.289|75|*
Bondi|Sydney|-33.891|151.277|155|*
Tamarama|Sydney|-33.900|151.271|130
Bronte|Sydney|-33.903|151.269|125
Coogee|Sydney|-33.921|151.259|95
Maroubra|Sydney|-33.949|151.258|100
Cronulla|Sydney|-34.053|151.156|100|*
Wanda|Sydney|-34.041|151.165|130
Garie|Royal National Park|-34.175|151.066|125
Stanwell Park|Illawarra|-34.229|150.990|115
Thirroul|Illawarra|-34.317|150.928|90
Wollongong|North Beach|-34.415|150.902|80|*
Bombo|Kiama|-34.655|150.856|90
Kiama|Surf Beach|-34.674|150.855|85
Werri|Gerringong|-34.738|150.835|100
Seven Mile Beach|Gerroa|-34.780|150.810|115
Mollymook|Ulladulla|-35.332|150.474|105|*
Malua Bay|Eurobodalla|-35.794|150.231|100
Broulee|Eurobodalla|-35.855|150.177|60
Narooma|Eurobodalla|-36.225|150.140|100
QLD
Snapper Rocks|Gold Coast|-28.163|153.549|25|*
Coolangatta|Gold Coast|-28.166|153.538|20
Kirra|Gold Coast|-28.166|153.526|20
Currumbin|Gold Coast|-28.128|153.486|50
Burleigh Heads|Gold Coast|-28.087|153.454|70|*
Miami|Gold Coast|-28.070|153.445|70
Surfers Paradise|Gold Coast|-28.002|153.431|85|*
Main Beach|Gold Coast|-27.975|153.429|85
Point Lookout|North Stradbroke Island|-27.437|153.540|110
Cylinder Beach|North Stradbroke Island|-27.424|153.532|10
Kings Beach|Caloundra|-26.803|153.143|130
Mooloolaba|Sunshine Coast|-26.681|153.121|20
Alexandra Headland|Sunshine Coast|-26.670|153.108|60
Maroochydore|Sunshine Coast|-26.655|153.103|75
Coolum|Sunshine Coast|-26.529|153.092|80|*
Peregian|Sunshine Coast|-26.482|153.097|80
Sunshine Beach|Noosa|-26.408|153.111|85
Noosa|Main Beach|-26.385|153.092|0|*
Rainbow Beach|Cooloola Coast|-25.904|153.093|40
Agnes Water|Discovery Coast|-24.211|151.908|65
VIC
Lakes Entrance|Gippsland|-37.887|147.995|165
Woodside Beach|Gippsland|-38.548|146.978|145
Cape Woolamai|Phillip Island|-38.545|145.337|215|*
Smiths Beach|Phillip Island|-38.505|145.255|185
Kilcunda|Bass Coast|-38.553|145.477|215
Point Leo|Mornington Peninsula|-38.423|145.074|150
Gunnamatta|Mornington Peninsula|-38.448|144.858|220
Portsea Back Beach|Mornington Peninsula|-38.336|144.698|215
Ocean Grove|Bellarine|-38.273|144.525|165
Thirteenth Beach|Barwon Heads|-38.287|144.455|190
Torquay|Surf Coast|-38.340|144.323|125
Jan Juc|Surf Coast|-38.348|144.307|150
Bells Beach|Surf Coast|-38.370|144.283|140|*
Anglesea|Surf Coast|-38.415|144.190|150
Fairhaven|Surf Coast|-38.467|144.084|145
Lorne|Surf Coast|-38.539|143.978|100|*
Apollo Bay|Otways|-38.757|143.671|100
Johanna|Otways|-38.763|143.377|215
Warrnambool|Lady Bay|-38.394|142.485|165
Port Fairy|East Beach|-38.376|142.244|110
Bridgewater Bay|Portland|-38.368|141.405|190
SA
Middleton|Fleurieu|-35.514|138.704|160|*
Goolwa|Fleurieu|-35.522|138.768|205
Waitpinga|Fleurieu|-35.636|138.495|190
Parsons|Fleurieu|-35.638|138.474|180
Port Noarlunga|Adelaide|-35.152|138.467|265
Moana|Adelaide|-35.197|138.469|265|*
Robe|Long Beach|-37.137|139.790|290
Pondalowie Bay|Yorke Peninsula|-35.236|136.836|285
Vivonne Bay|Kangaroo Island|-35.982|137.183|190
Pennington Bay|Kangaroo Island|-35.853|137.745|190
Cactus|Penong|-32.075|132.990|220
WA
Trigg|Perth|-31.876|115.751|265|*
Scarborough|Perth|-31.894|115.752|265
City Beach|Perth|-31.938|115.753|265
Cottesloe|Perth|-31.994|115.750|270|*
Leighton|Fremantle|-32.026|115.750|265
Lancelin|Gingin Coast|-31.017|115.324|265
Geraldton|Back Beach|-28.790|114.597|255
Jacques Point|Kalbarri|-27.733|114.143|255
Yallingup|Margaret River|-33.640|115.025|290
Smiths Beach|Margaret River|-33.655|115.010|280
Gracetown|Margaret River|-33.867|114.986|265
Margaret River|Surfers Point|-33.977|114.988|265|*
Denmark|Ocean Beach|-35.034|117.328|200
Albany|Middleton Beach|-35.024|117.918|100
Esperance|West Beach|-33.886|121.884|200
Cable Beach|Broome|-17.932|122.208|285
TAS
Clifton Beach|Hobart|-42.990|147.527|175|*
Park Beach|Dodges Ferry|-42.869|147.603|185
Eaglehawk Neck|Tasman Peninsula|-43.013|147.930|80
Friendly Beaches|Freycinet|-41.995|148.287|90
Redbill Beach|Bicheno|-41.862|148.302|55|*
Scamander|East Coast|-41.462|148.266|90
Binalong Bay|Bay of Fires|-41.249|148.310|30
Cloudy Bay|Bruny Island|-43.455|147.215|180
Strahan|Ocean Beach|-42.150|145.266|265
Marrawah|North West Coast|-40.913|144.672|260`;
const b = fs.readFileSync(new URL('../public/coast.bin', import.meta.url)), rings = readCoast(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), out = []; let st = '';
for (const line of LIST.trim().split('\n')) {
  if (!line.includes('|')) { st = line; continue; }
  const [name, place, lat, lon, face, pop] = line.split('|'), q = placeFacing(rings, +lat, +lon, +face); if (!q) { console.log('NO COAST', name, place); continue; }
  const id = (name + '-' + place).toLowerCase().replace(/[^a-z0-9]+/g, '-'); if (out.some(o => o[0] === id)) throw new Error('twice: ' + id);
  if (process.argv.includes('-v')) console.log(st, name.padEnd(20), 'off by', q.away, 'km, open', q.open.join(' '), 'sea', q.sea.join(), 'wide', q.wide);
  out.push([id, name, place, st, q.lat, q.lon, q.face, q.open, q.sea, pop ? 1 : 0]);
}
fs.writeFileSync(new URL('../public/beaches.js', import.meta.url), `// Made by tools/beaches.mjs. Don't edit this by hand.\n// id, name, area, state, latitude, longitude, direction it faces, openness to swell from N NE E SE S SW W NW, offshore point, popular\nexport default [\n${out.map(o => '  ' + JSON.stringify(o)).join(',\n')}\n];\n`);
console.log(out.length, 'beaches');
