// The Figurenrunde Claude designed for Englisch 5 (Lehrkraft 11.12.2026: „die Figuren entwirfst du“): five children
// in their first year at a secondary school in Brighton, their form tutor, a dog and the place. Like the German
// children in Klasse 5, they start at a new school; Lena has just moved there from Stuttgart, so the class sees England
// through her eyes. Original characters, not those of a textbook. The teacher changes what she likes on the
// Figurenbogen; the voices she makes in her speech program from `voice` and `intro`.
import { uid } from '../model/ops';
import type { Figur } from './types';

export type FigurVorschlag = Pick<Figur, 'art' | 'name' | 'role' | 'about' | 'speech' | 'looks' | 'intro' | 'voice'>;

const UNIFORM = 'At school: Seaview School uniform (navy blazer with a small teal badge, white shirt, navy-and-teal striped tie, grey trousers or grey skirt, black shoes).';

export const RUNDE_ENGLISCH_5: FigurVorschlag[] = [
  {
    art: 'person',
    name: 'Lena Weber',
    role: '11, new in Brighton (from Stuttgart, Germany)',
    about:
      'Lena is 11 and comes from Stuttgart in Germany. In the summer her family moved to Brighton because her mum Katrin got a job as an engineer at the wind farm out at sea. Her dad Jonas is a translator and works at home; her little brother Finn is 7. They live in a small terraced house with a blue door in Hove, next door to Maya. Lena is in Year 7, form 7E, at Seaview School. She loves drawing comics, swimming in the sea (even when it is cold) and her bike. She misses her grandma Oma Gisela, her best friend Emma and German bread. She writes a video diary in English for her old class in Stuttgart. Curious, brave and friendly; sometimes homesick; she makes mistakes in English, laughs about them and learns.',
    speech: 'Clear, simple English. Often asks: "What does … mean?", "Can you say that again, please?" Likes: "Oh, cool!", "Really?" Sometimes a German word slips out ("Ach so!", "Oma").',
    looks:
      '11-year-old girl, light skin with a few freckles on her nose, straight dark-blond shoulder-length hair, usually in a high ponytail with a mustard-yellow scrunchie, grey-blue eyes, slim, average height. Free time: mustard-yellow hoodie, dark-blue jeans, white trainers, a small yellow backpack. ' +
      UNIFORM,
    intro: "Hi, I'm Lena. I'm eleven and I'm from Stuttgart in Germany. Now I live in Brighton, by the sea. Everything is new – my school, my street and my friends!",
    voice: 'Girl, 11 years old. German native speaker with very good English and a light German accent. Friendly, curious and clear. Medium pitch, calm and clear pace for young learners of English.',
  },
  {
    art: 'person',
    name: 'Maya Clarke',
    role: "11, Lena's neighbour, loves animals",
    about:
      "Maya is 11 and lives next door to Lena in Hove; she is Lena's first friend in England. Her mum Sarah is a nurse at the hospital, her dad Marcus drives a red Brighton bus, and her big brother Kyle (15) plays the drums – very loudly. Her gran, Granny Pearl, came from Jamaica and bakes the best cakes. Maya has a beagle, Biscuit. She loves animals and wants to be a vet, she dances in a street dance group and bakes cupcakes. Chatty, warm, full of energy and ideas, a bit bossy; she laughs a lot and explains British things to Lena.",
    speech: 'Fast and lively. Likes: "Come on!", "No way!", "Brilliant!", "Guess what!" Asks lots of questions.',
    looks:
      '11-year-old Black British girl, dark-brown skin, brown eyes, big curly black hair in two puffs with orange hair ties, round face, wide smile, medium height. Free time: orange T-shirt or orange rain jacket, light-blue denim dungarees, white trainers with orange laces. ' +
      UNIFORM,
    intro: "Hello! I'm Maya and I live next door to Lena. This is my dog, Biscuit. He's very naughty – but I love him!",
    voice: 'Girl, 11 years old, British, Southern English accent (Brighton). Bright, energetic and warm, laughs easily. Medium-high pitch, lively but clear pace.',
  },
  {
    art: 'person',
    name: 'Sam Okafor',
    role: '11, football fan, tells jokes',
    about:
      "Sam is 11 and lives in a flat near the station with his mum Grace (a primary school teacher), his dad Emeka (a cook who makes the best jollof rice) and his twin sisters Ada and Joy (6). His family is from Nigeria; Sam was born in Brighton. He is a big fan of Brighton & Hove Albion, \"the Seagulls\", and plays football for a youth team on Saturdays. He loves jokes, is good at maths, is often late and sometimes forgets his homework. Kind and helpful; he looks after his little sisters.",
    speech: 'Relaxed and cheerful, short sentences. Likes: "Mate!", "Easy!", "Sorry, sorry, I\'m late!", "Do you want to hear a joke?"',
    looks:
      '11-year-old Black British boy of Nigerian heritage, dark skin, brown eyes, short black hair with a shaved side-parting line, tall and lanky for his age, big friendly grin. Free time: blue-and-white striped football shirt without logos, black tracksuit trousers, grey trainers, often a football under his arm. ' +
      UNIFORM +
      ' His tie is always a bit crooked.',
    intro: "Hi, I'm Sam. I love football – my team is Brighton and Hove Albion! And I love jokes. Do you want to hear one?",
    voice: "Boy, 11 years old, British, South-East English accent. Cheerful, relaxed and cheeky; his voice hasn't broken yet. Medium pitch, normal pace.",
  },
  {
    art: 'person',
    name: 'Priya Shah',
    role: '12, books, science and the violin',
    about:
      'Priya is 12, the oldest in form 7E. She lives with her mum Anjali (a pharmacist), her dad Raj (he has a bicycle shop, \"Shah\'s Bikes\"), her big sister Meera (16) and her grandmother, Ba. Her family is from India (Gujarat); they celebrate Diwali and Christmas. Priya loves books, science and the stars and wants to be an astronaut. She plays the violin in the school orchestra and goes to the chess club. Quiet at first, very clever, honest and patient; she helps others with homework but gets nervous before tests.',
    speech: 'Calm and polite, exact words. Likes: "Actually, …", "Did you know that …?", "Let me think." Loves facts.',
    looks:
      '12-year-old British Indian girl, light-brown skin, dark-brown eyes, long straight black hair in one thick plait, round purple glasses, small and slim. Free time: purple jumper, black leggings, purple trainers, often a book or her violin case. ' +
      UNIFORM,
    intro: "Hello, I'm Priya. I'm twelve. I love books, science and the stars. Did you know that the sun is a star?",
    voice: 'Girl, 12 years old, British, standard Southern British English. Soft, thoughtful, precise pronunciation. Medium pitch, calm pace.',
  },
  {
    art: 'person',
    name: 'Jack Turner',
    role: '11, wheelchair basketball, computer games',
    about:
      'Jack is 11. His mum Linda and his dad Pete have a fish and chip shop on the seafront, \"Turner\'s\"; his big sister Chloe (16) helps there on Saturdays. Jack uses a wheelchair. He plays wheelchair basketball every Saturday, loves computer games and builds robots in the coding club. He has a tortoise called Speedy. Funny, cheeky and competitive, good with computers, grumpy in the morning, always hungry.',
    speech: 'Quick and cheeky. Likes: "Easy!", "Game over!", "Seriously?", "Bet I\'m faster than you!"',
    looks:
      '11-year-old white British boy, pale skin with lots of freckles, messy ginger hair, green eyes. He sits in a sporty dark-grey manual wheelchair with bright green wheel rims. Free time: green hoodie, dark jeans, black trainers, a black cap worn backwards. ' +
      UNIFORM,
    intro: "Hi, I'm Jack. My mum and dad have got a fish and chip shop by the sea. I play wheelchair basketball – and I'm really good at it!",
    voice: "Boy, 11 years old, British, Southern English accent. Cheeky, lively and quick-witted; his voice hasn't broken yet. Medium pitch, quick but clear.",
  },
  {
    art: 'person',
    name: 'Mr Evans',
    role: 'Form tutor of 7E and English teacher',
    about:
      'Owen Evans is 38 and comes from Cardiff in Wales. He is the form tutor of 7E at Seaview School and teaches English. He cycles to school every day, plays the guitar, loves rugby and tells bad jokes. He has a cat called Merlin. Friendly and fair, but strict about homework. He sometimes says Welsh words, like "Bore da!" (good morning).',
    speech: 'Warm, clear teacher talk. Likes: "Right, everyone!", "Well done!", "Quiet, please.", "Bore da!"',
    looks:
      'Man, 38, white Welsh, short dark-brown hair, neat short beard, brown eyes, tall, friendly smile. Teal knitted jumper over a light-blue shirt, dark-grey trousers, brown shoes, a lanyard with a blank school ID card.',
    intro: "Bore da – that's \"good morning\" in Welsh! I'm Mr Evans, the form tutor of 7E. Welcome to Seaview School!",
    voice: 'Man, late thirties, Welsh accent (Cardiff). Warm, friendly teacher voice with a smile in it, very clear. Low-medium pitch, calm pace.',
  },
  {
    art: 'tier',
    name: 'Biscuit',
    role: "Maya's beagle",
    about:
      "Biscuit is Maya's dog, a young beagle, 2 years old. He loves food (biscuits most of all, so his name), steals socks, chases seagulls on the beach and is afraid of the hoover. He often makes trouble in the stories – and everybody loves him.",
    speech: 'Barks ("Woof!") and howls when he is happy.',
    looks: 'Young beagle dog: tricolour coat (white, tan and black), long floppy ears (the left one often flipped inside out), white tip on the tail, red collar with a round silver tag.',
    intro: '',
    voice: 'Beagle: short happy barks and a howl (sound effects, no words).',
  },
  {
    art: 'ort',
    name: 'Seaview School, Brighton',
    role: 'Where the stories happen',
    about:
      'Brighton is a town by the sea on the south coast of England, one hour from London by train: the pier with its rides, the pebble beach, seagulls, colourful houses, the Royal Pavilion, small shops in the Lanes, red-and-white buses. Lena, Maya, Sam, Priya and Jack go to Seaview School, a secondary school, and are in Year 7, form 7E, with Mr Evans. School starts at 8:45 and ends at 3:15; everybody wears a school uniform; lunch is in the canteen; after school there are clubs (football, chess, coding, orchestra, street dance).',
    speech: '',
    looks:
      'Seaview School: a modern two-storey school building of red brick with big windows and teal doors, a playground with benches and trees, the sea in the distance. Brighton: pebble beach, a long Victorian pier with rides, colourful terraced houses, seagulls.',
    intro: '',
    voice: '',
  },
];

/** Whether Claude's Figurenrunde fits the curriculum: Englisch 5. */
export const hasProposal = (subject: string, grade: number) => /^(englisch|english)$/i.test(subject.trim()) && grade === 5;

/** The proposal as Figuren of a curriculum, after those it has. */
export function proposalFor(subject: string, grade: number, firstOrder: number, now = Date.now()): Figur[] {
  return RUNDE_ENGLISCH_5.map((v, k) => ({ id: uid(), subject, grade, order: firstOrder + k, ...v, voiceName: '', portrait: '', sheet: '', sample: '', updatedAt: now }));
}
