const badWords = new Set([
  'fuck', 'fucking', 'fucked', 'fucker', 'fuckers',
  'shit', 'shitting', 'shitted', 'shitter',
  'ass', 'asses', 'asshole', 'assholes',
  'bitch', 'bitches', 'bitching', 'bitchy',
  'bastard', 'bastards',
  'damn', 'dammit',
  'crap', 'crappy',
  'dick', 'dicks', 'dickhead',
  'piss', 'pissing', 'pissed',
  'slut', 'sluts', 'slutty',
  'whore', 'whores',
  'cock', 'cocks',
  'cunt', 'cunts',
  'twat', 'twats',
  'prick', 'pricks',
  'motherfucker', 'motherfucking',
  'bullshit',
  'nigga', 'nigger', 'niggas',
  'fag', 'faggot', 'fags',
  'retard', 'retarded',
  'chink',
  'spic',
  'kike',
  'dyke',
  'tranny',
  'porn', 'porno', 'pornography',
  'suck', 'sucks',
  'screw', 'screwing',
]);

function containsBadWord(text) {
  if (!text || typeof text !== 'string') return false;
  const words = text.toLowerCase().split(/[\s,\.!?;:'"()\[\]{}\/\\@#$%^&*+=<>~`|_-]+/);
  return words.some(word => badWords.has(word));
}

module.exports = { badWords, containsBadWord };
