import { makeSplitter, type Gloss } from '../lib/explain'

export const GLOSSARY: Gloss[] = [
  { term: 'prehab', match: ['prehab', 'prehabilitation'], def: 'Getting fitter and healthier before an operation, such as walking more, eating well and stopping smoking, so you recover faster.' },
  { term: 'pre-operative assessment', match: ['pre-operative assessment', 'pre-op assessment', 'pre-assessment'], def: "A check-up before your operation, usually with a nurse, to make sure you're ready. They may do blood tests and go through your medicines." },
  { term: 'anaesthetist', match: ['anaesthetist', 'anaesthetists'], def: "The doctor who keeps you asleep or numb and comfortable during the operation, and looks after you while it happens." },
  { term: 'keyhole surgery', match: ['keyhole surgery', 'keyhole'], def: 'An operation done through a few small cuts, using a camera, instead of one large cut. Recovery is usually quicker.' },
  { term: 'physiotherapist', match: ['physiotherapists', 'physiotherapist', 'physio'], def: 'A health professional who helps you move, exercise and get strong again after an operation.' },
  { term: 'day case', match: ['day case', 'day-case'], def: 'An operation where you go home the same day, without staying overnight.' },
  { term: 'units', match: ['units'], def: 'A unit is a measure of alcohol. A pint of normal-strength beer is about 2 units; a small glass of wine is about 1.5 units.' },
  { term: 'PALS', match: ['PALS', 'Patient Advice and Liaison Service'], def: "The Patient Advice and Liaison Service: a free, confidential hospital team that helps with questions and concerns about your care." },
  { term: 'ICB', match: ['ICB', 'integrated care board'], def: 'Integrated care board: the local NHS body that plans and pays for health services in your area.' },
  { term: 'PIDMAS', match: ['PIDMAS'], def: 'A national NHS scheme that offers some patients who have waited a long time the chance to move to another hospital.' },
  { term: 'referral', match: ['referral', 'referred'], def: 'When your GP or another doctor asks a hospital team to see you. Your wait is counted from the date the hospital receives it.' },
  { term: 'NHS 111', match: ['NHS 111'], def: "The NHS helpline and website for when you need help urgently but it isn't an emergency. Call 111 or go to 111.nhs.uk." },
]
export const split = makeSplitter(GLOSSARY)
