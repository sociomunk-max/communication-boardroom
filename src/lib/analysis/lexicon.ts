// Phrase lists used by the on-device language analyser. Matching is done on
// lower-cased, punctuation-stripped text with word boundaries.

export const FILLERS = ["um", "umm", "uh", "uhh", "uhm", "erm", "er", "ah", "hmm", "you know", "i mean", "basically", "literally", "like um", "so yeah", "or whatever", "stuff like that"];

export const HEDGES = ["i think", "i guess", "maybe", "perhaps", "kind of", "sort of", "hopefully", "i feel like", "probably", "i'm not sure", "im not sure", "try to", "a little bit", "sorry", "just wanted", "i hope", "might be", "could be", "if that makes sense", "does that make sense"];

export const STORY = ["when i was", "years ago", "one day", "i remember", "last year", "picture this", "imagine", "there was a", "she said", "he said", "she told me", "he told me", "the moment", "that night", "that morning", "back in", "i'll never forget", "it was", "true story", "my first", "i walked into", "i was sitting"];

export const PURPOSE = ["i believe", "we believe", "matters", "mission", "purpose", "why we", "the reason we", "imagine a world", "the future", "together we", "what if we", "this is about", "deserve", "we exist to", "the world needs"];

export const JARGON = ["synergy", "synergies", "leverage", "paradigm", "holistic", "scalable", "robust", "disrupt", "disruptive", "ecosystem", "bandwidth", "circle back", "best in class", "value add", "deep dive", "low hanging", "move the needle", "utilize", "seamless", "cutting edge", "game changer", "end to end", "stakeholders", "ai powered", "next generation", "revolutionary", "world class", "best of breed", "operationalize", "omnichannel"];

export const YOU = ["you", "your", "you're", "youre", "yours", "you'll"];

export const CTA = ["join us", "sign up", "invest", "let's", "lets", "i'm asking", "we're raising", "we are raising", "the ask", "next step", "commit", "schedule", "start today", "i want you to", "i'd like you to", "can we", "shall we", "book a"];

export const OVERSHARE = ["our budget", "we can go as low", "the lowest we", "we really need", "we're desperate", "we have to close", "our deadline", "we're flexible", "whatever you think", "we can do whatever", "discount", "lowest price", "we'd take", "we will accept", "honestly we", "to be honest we", "we're running out", "we only have"];

export const EXAMPLE = ["for example", "for instance", "specifically", "case in point", "one customer", "last week", "last month", "to give you an example", "take", "consider"];

export const QUESTION_STARTS = ["what", "how", "why", "who", "when", "where", "have you", "do you", "did you", "can you", "could you", "would you", "is it", "are you", "what if", "imagine"];

export const WEAK_OPENINGS = ["so", "um", "uh", "hi my name is", "hello my name is", "hi everyone", "hello everyone", "today i'm going to", "today im going to", "i'm going to talk about", "im going to talk about", "thank you for having me", "thanks for having me", "let me start by", "before i begin", "i'm here to talk", "okay so", "alright so", "basically"];

export const NUMBER_WORDS = ["percent", "%", "million", "billion", "thousand", "hundred", "times", "dollars", "x", "half", "double", "triple", "quarter", "twice"];

export const STOP_WORDS = new Set("the a an and or but so to of in on at for with is are was were be been it that this i you we they he she my our your their as by from not do did have has had will would can could just about into than then there here what which who how why when where if also very really".split(" "));
