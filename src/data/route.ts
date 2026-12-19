// One parcel, five stops. The copy here is the page's real text (rendered as HTML); the 3D only
// illustrates it. Tracking codes and times are examples: Owa is a concept and has no real data.

export type StopId = 'yaba' | 'ojuelegba' | 'bridge' | 'obalende' | 'vi';

export type Stop = {
  id: StopId;
  n: number;
  place: string;
  short: string; // the hero list line
  title: string;
  body: string;
  status: string; // what the example tracker says while the parcel is here
  next: string;
  time: string; // example time on the tracker
};

export const EXAMPLE_CODE = 'OW-4821';

export const stops: Stop[] = [
  {
    id: 'yaba',
    n: 1,
    place: 'Yaba',
    short: 'drop it at a kiosk',
    title: 'Drop it at a kiosk',
    body: 'Hand your parcel to any kiosk with the yellow Owa sticker. They scan it in, and you get a tracking code by text before you walk away.',
    status: 'Dropped at Mama Bisi’s kiosk, Yaba',
    next: 'Next: the danfo to Ojuelegba',
    time: '09:12',
  },
  {
    id: 'ojuelegba',
    n: 2,
    place: 'Ojuelegba',
    short: 'sorted on the bus',
    title: 'Sorted on the bus',
    body: 'Parcels ride on the roof rack, packed by where they’re going. Nothing sits in a warehouse overnight waiting for a van.',
    status: 'On the danfo at Ojuelegba',
    next: 'Next: Third Mainland Bridge',
    time: '10:05',
  },
  {
    id: 'bridge',
    n: 3,
    place: 'Third Mainland Bridge',
    short: 'live map, honest ETA',
    title: 'Live map, honest ETA',
    body: 'Follow the bus on the map. When traffic slows on the bridge, the arrival time changes, and the tracker tells you why.',
    status: 'On Third Mainland Bridge',
    next: 'Next: Obalende. Traffic is moving.',
    time: '10:48',
  },
  {
    id: 'obalende',
    n: 4,
    place: 'Obalende',
    short: 'handed to a runner',
    title: 'Handed to a runner',
    body: 'The danfo stops at the Obalende park. A runner who knows the Island takes your parcel the rest of the way in a small Owa van.',
    status: 'With your runner at Obalende',
    next: 'Next: your door on Victoria Island',
    time: '11:20',
  },
  {
    id: 'vi',
    n: 5,
    place: 'Victoria Island',
    short: '“Owa!” and a code at the door',
    title: '“Owa!” at your door',
    body: 'The runner calls out when they arrive. You read out the 4-digit code from your text, and only then is it marked delivered.',
    status: 'Delivered on Victoria Island',
    next: 'Code checked at the gate',
    time: '11:52',
  },
];
