// What a rider is made of. Physics (body sizes, joints) is shared by all riders in entities/rider.ts;
// each rider file only supplies its identity, price and look.

export interface RiderLook {
  skin: string;
  skinBack: string;
  shirt: string;
  shirtBack: string;
  pants: string;
  pantsBack: string;
  hair: string;
  shoe: string;
  sole: string;
  /** Hair shape. Default 'short'. */
  hairStyle?: 'short' | 'neat' | 'ponytail' | 'bald';
  glasses?: boolean;
  /** Colours of optional extras. */
  tie?: string;
  headband?: string;
  moustache?: string;
}

export interface RiderDef {
  id: string;
  name: string;
  blurb: string;
  /** Coins to unlock. 0 = owned from the start. */
  price: number;
  /** Extra hit (m/s) bones take before cracking. Negative = brittle. 0 = average. */
  toughness: number;
  /** Multiplies how hard the rider holds on before being thrown off. 1 = average. */
  grip: number;
  look: RiderLook;
}
