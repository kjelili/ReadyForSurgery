/**
 * All patient-facing content lives here. Every change must:
 *  1. bump CONTENT.version,
 *  2. update CONTENT.reviewed,
 *  3. be signed off by the named clinical reviewer before release (record it in CONTENT.reviewer).
 * Content is general information only: no symptom tracking, scoring or personalised advice
 * (keeps the product outside medical device scope).
 */

export type When = 'Now' | 'Before' | 'Week before' | 'Mine'
export type SourceId = 'rcoa' | 'cpoc' | 'betterhealth' | 'nhs111' | 'talking' | 'cmo'

export interface Tip { ic: string; t: string; d: string; e: string; src: SourceId[] }
export interface CheckItem { id: string; t: string; w: When }
export interface Question { id: string; t: string }
export interface Procedure { id: string; n: string; s: string; tips: Tip[]; check: CheckItem[]; qs: Question[] }

export const CONTENT = {
  version: '2026.4',
  reviewed: '2026-12-16',
  nextReview: '2027-06-15',
  reviewer: null as string | null, // set to "Name, role" once clinically signed off
}

export const SOURCES: Record<SourceId, { name: string; org: string; url: string }> = {
  rcoa: { name: 'Fitter Better Sooner', org: 'Royal College of Anaesthetists', url: 'https://www.rcoa.ac.uk/fitterbettersooner' },
  cpoc: { name: 'Preparing for surgery: patient information', org: 'Centre for Perioperative Care', url: 'https://www.cpoc.org.uk/patients' },
  betterhealth: { name: 'Better Health', org: 'NHS', url: 'https://www.nhs.uk/better-health/' },
  nhs111: { name: 'NHS 111 online', org: 'NHS', url: 'https://111.nhs.uk/' },
  talking: { name: 'NHS Talking Therapies', org: 'NHS', url: 'https://www.nhs.uk/nhs-services/mental-health-services/find-nhs-talking-therapies-for-anxiety-and-depression/' },
  cmo: { name: 'UK Chief Medical Officers’ low-risk drinking guidelines', org: 'Department of Health and Social Care', url: 'https://www.gov.uk/government/publications/alcohol-consumption-advice-on-low-risk-drinking' },
}

export const GENERAL: Tip[] = [
  { ic: 'walk', t: 'Move a bit more every day', d: 'Fitter people recover faster. Aim to build up to 150 minutes a week of activity that makes you a little out of breath, such as brisk walking, swimming or cycling, plus some strength exercises. Start gently and build up. If you have a heart or lung condition, check with your GP first.', e: "Being fitter helps you get better faster. Walk a bit more each day. Build up slowly. If you have heart or lung problems, ask your GP first.", src: ['rcoa', 'betterhealth'] },
  { ic: 'smoke', t: 'Stop smoking', d: 'Stopping, even a few weeks before surgery, lowers the risk of chest and wound problems. Your local stop smoking service is free and doubles your chance of quitting.', e: "Smoking makes surgery more risky. Try to stop now. Your local stop smoking service is free. It can help you.", src: ['rcoa', 'betterhealth'] },
  { ic: 'drink', t: 'Cut down on alcohol', d: "Keep to 14 units a week or less, spread over 3 or more days. If you drink heavily every day, don't stop suddenly. Talk to your GP first, because stopping abruptly can be dangerous.", e: "Drink less alcohol. Have no more than 14 units a week. If you drink a lot every day, do not stop all at once. Talk to your GP first.", src: ['cmo', 'rcoa'] },
  { ic: 'food', t: 'Eat well', d: 'Eat a balanced diet with enough protein (fish, eggs, beans, lentils, meat, dairy) to help healing. If you have been losing weight without trying, tell your GP or hospital team.', e: "Eat healthy meals. Eat foods like fish, eggs, beans, meat and milk. They help your body heal. Tell your GP if you are losing weight without trying.", src: ['rcoa'] },
  { ic: 'health', t: 'Get long-term conditions under control', d: 'If you have diabetes, high blood pressure, anaemia, or heart or lung disease, ask your GP or practice nurse for a check-up. Good control can avoid your operation being postponed on the day.', e: "If you have diabetes, high blood pressure or heart or lung problems, see your GP or nurse for a check-up. This can stop your operation being put off.", src: ['cpoc', 'rcoa'] },
  { ic: 'pill', t: 'Know your medicines', d: "Keep an up-to-date list of everything you take, including over-the-counter medicines and supplements. Ask the hospital which ones to take or pause before surgery. Don't change anything yourself.", e: "Write a list of all your medicines. Ask the hospital which ones to take before your operation. Do not change your medicines yourself.", src: ['cpoc'] },
  { ic: 'mind', t: 'Look after your mind', d: 'Waiting can be stressful. Sleep, routine, staying connected with people and breathing exercises all help. If you feel low or anxious most days, talk to your GP. You can also refer yourself to NHS Talking Therapies.', e: "Waiting can be worrying. Try to sleep well and keep in touch with people. If you feel low or anxious most days, talk to your GP.", src: ['rcoa', 'talking'] },
  { ic: 'home', t: 'Plan your recovery now', d: 'Arrange a lift home, someone to stay with you if you need it, time off work, and help with shopping, pets or caring responsibilities.', e: "Plan now for after your operation. Who will take you home? Who can stay with you? Who can help with shopping, pets or caring?", src: ['cpoc'] },
]

export const GENERAL_CHECK: CheckItem[] = [
  { id: 'g1', t: 'Write a list of all my medicines and supplements', w: 'Now' },
  { id: 'g2', t: 'Start a daily walk or activity and build it up each week', w: 'Now' },
  { id: 'g3', t: 'Contact my local stop smoking service (if I smoke)', w: 'Now' },
  { id: 'g4', t: 'Book a check-up for any long-term condition with my GP or practice nurse', w: 'Now' },
  { id: 'g5', t: 'Keep alcohol to 14 units a week or less', w: 'Now' },
  { id: 'g6', t: 'Arrange time off work', w: 'Before' },
  { id: 'g7', t: 'Arrange a lift home and someone to stay with me if needed', w: 'Before' },
  { id: 'g8', t: 'Make sure the hospital has my current phone number and address', w: 'Before' },
  { id: 'g9', t: "Read and follow my hospital's instructions on eating, drinking and medicines", w: 'Week before' },
  { id: 'g10', t: 'Pack a bag: medicines in their boxes, glasses, charger, loose comfortable clothes', w: 'Week before' },
]

export const GENERAL_QS: Question[] = [
  { id: 'q1', t: 'What are the benefits of this operation for me?' },
  { id: 'q2', t: 'What are the risks, and how likely are they for someone like me?' },
  { id: 'q3', t: 'What are the alternatives, including non-surgical options?' },
  { id: 'q4', t: 'What happens if I wait or decide not to have it?' },
  { id: 'q5', t: 'Is there anything I can do now to lower my risk and recover faster?' },
  { id: 'q6', t: 'Will it be a day case or an overnight stay?' },
  { id: 'q7', t: 'Which of my medicines should I take or pause before the operation, and when?' },
  { id: 'q8', t: 'How long until I can drive, work, lift and exercise again?' },
  { id: 'q9', t: "Who do I contact if I have problems or questions while I'm waiting?" },
  { id: 'q10', t: 'Could I be offered an earlier date somewhere else?' },
]

export const PROCEDURES: Procedure[] = [
  { id: 'joint', n: 'Hip or knee replacement', s: 'Joint surgery', tips: [
    { ic: 'muscle', t: 'Strengthen the muscles around the joint', d: 'Strong thigh and hip muscles make recovery easier. Ask about a physiotherapy referral or a local prehab or exercise class. Low-impact options such as swimming, cycling and chair exercises are kind to painful joints.', e: "Strong leg muscles help you recover. Ask about exercises or a class. Swimming, cycling and chair exercises are gentle on your joints.", src: ['rcoa'] },
    { ic: 'scale', t: 'Weight', d: 'If you are carrying extra weight, losing even a little can reduce pressure on the joint and lower surgical risk. Ask your GP about free weight management support.', e: "If you are heavy, losing a little weight can help. It takes pressure off your joint. Ask your GP for free help.", src: ['rcoa', 'betterhealth'] },
    { ic: 'home', t: 'Get your home ready', d: "After surgery you'll be on crutches or a frame for a while. Remove trip hazards like loose rugs and cables, put everyday items at waist height, and think about a firm chair with arms.", e: "After surgery you will use crutches or a frame. Move rugs and wires off the floor. Put things you use every day where you can reach them.", src: ['cpoc'] },
    { ic: 'skin', t: 'Look after your skin and feet', d: 'Cuts, sores or infections on the leg can delay surgery. Tell the hospital about any skin problems before your date.', e: "Cuts or sores on your legs can delay your operation. Tell the hospital if you have any.", src: ['cpoc'] },
  ], check: [
    { id: 'j1', t: 'Ask my GP or surgeon about physiotherapy or a prehab class', w: 'Now' },
    { id: 'j2', t: 'Do my exercises most days', w: 'Now' },
    { id: 'j3', t: 'Remove rugs and trip hazards at home', w: 'Before' },
    { id: 'j4', t: 'Put everyday items at waist height', w: 'Before' },
    { id: 'j5', t: 'Arrange help with shopping and housework for the first weeks', w: 'Before' },
  ], qs: [
    { id: 'jq1', t: 'How long will I need crutches or a walking aid?' },
    { id: 'jq2', t: 'Will I need any equipment at home, and who arranges it?' },
    { id: 'jq3', t: 'What exercises should I do before the operation?' },
  ]},
  { id: 'cataract', n: 'Cataract surgery', s: 'Eye', tips: [
    { ic: 'car', t: 'Arrange transport', d: "You won't be able to drive yourself home, and you shouldn't drive until you're told your vision meets the legal standard.", e: "You cannot drive home after your operation. Ask someone to take you. Do not drive until you are told it is safe.", src: ['cpoc'] },
    { ic: 'drop', t: 'Eye drops after surgery', d: "You'll usually need eye drops for a few weeks afterwards. If you find drops hard to put in, ask about aids or arrange for someone to help.", e: "You will need eye drops for a few weeks after. If drops are hard for you, ask for help.", src: ['cpoc'] },
    { ic: 'glasses', t: 'Glasses', d: "Your glasses prescription will probably change after surgery. Ask when to have a new eye test, and don't buy new glasses before the operation.", e: "Your glasses may need to change after surgery. Do not buy new glasses before your operation.", src: ['cpoc'] },
    { ic: 'health', t: 'Other conditions', d: 'Tell the eye team about diabetes, blood thinners or problems lying flat. These can affect planning.', e: "Tell the eye team if you have diabetes, take blood thinners or find it hard to lie flat.", src: ['cpoc'] },
  ], check: [
    { id: 'c1', t: 'Arrange a lift to and from the hospital', w: 'Before' },
    { id: 'c2', t: 'Check I or someone else can put in eye drops', w: 'Before' },
    { id: 'c3', t: "Plan to avoid driving until I'm told it's safe", w: 'Before' },
  ], qs: [
    { id: 'cq1', t: 'Which eye will be done first, and when would the second be done?' },
    { id: 'cq2', t: 'When can I drive, swim and wear eye make-up again?' },
    { id: 'cq3', t: 'When should I have my next eye test for new glasses?' },
  ]},
  { id: 'hernia', n: 'Hernia repair', s: 'Groin or tummy', tips: [
    { ic: 'lift', t: 'Lifting and straining', d: 'Ask your team which activities to avoid while you wait. Keep active, but get help with heavy loads if lifting makes the hernia worse.', e: "Ask what you should not lift while you wait. Get help with heavy things.", src: ['cpoc'] },
    { ic: 'food', t: 'Avoid constipation', d: 'Straining puts pressure on a hernia. Drink plenty of fluids and eat fibre. This also helps after the operation.', e: "Try not to strain on the toilet. Drink plenty of water. Eat fruit, vegetables and wholegrain foods.", src: ['cpoc'] },
    { ic: 'alert', t: 'Know the warning signs', d: "If the hernia becomes very painful, firm or can't be pushed back in, especially with vomiting, get urgent help straight away. Call 999 or go to A&E.", e: "If your hernia gets very painful or hard, or you are being sick, get help straight away. Call 999 or go to A&E.", src: ['nhs111'] },
  ], check: [
    { id: 'h1', t: 'Know the warning signs that need urgent help', w: 'Now' },
    { id: 'h2', t: 'Arrange help with heavy lifting after surgery', w: 'Before' },
  ], qs: [
    { id: 'hq1', t: 'Will it be keyhole or open surgery, and why?' },
    { id: 'hq2', t: 'What can I safely lift while I wait, and after the operation?' },
  ]},
  { id: 'gall', n: 'Gallbladder removal', s: 'Usually keyhole', tips: [
    { ic: 'food', t: 'Food and symptoms', d: 'Some people find fatty meals bring on pain. Ask your team whether any diet changes would help you while you wait.', e: "Fatty food can cause pain for some people. Ask your team if you should change what you eat.", src: ['cpoc'] },
    { ic: 'alert', t: 'Know the warning signs', d: "Get urgent help if you have severe pain that doesn't settle, a high temperature, yellow skin or eyes, or dark urine. Contact NHS 111 or your GP the same day. Call 999 if you're very unwell.", e: "Get help the same day if you have bad pain that does not stop, a high temperature, or yellow skin or eyes. Call NHS 111 or your GP. Call 999 if you are very unwell.", src: ['nhs111'] },
    { ic: 'home', t: 'Day case planning', d: 'Many people go home the same day. Arrange an adult to take you home and stay with you overnight.', e: "Many people go home the same day. Ask an adult to take you home and stay with you that night.", src: ['cpoc'] },
  ], check: [
    { id: 'b1', t: 'Know the warning signs that need urgent help', w: 'Now' },
    { id: 'b2', t: 'Arrange an adult to stay with me the first night', w: 'Before' },
  ], qs: [
    { id: 'bq1', t: 'Is there anything I should eat or avoid while I wait?' },
    { id: 'bq2', t: 'Will I go home the same day?' },
  ]},
  { id: 'hyst', n: 'Hysterectomy', s: 'Gynaecology', tips: [
    { ic: 'mind', t: 'Pelvic floor exercises', d: "Starting pelvic floor exercises now can help your recovery. Ask your team or a women's health physiotherapist about them.", e: "Pelvic floor exercises can help you recover. Ask your team to show you how.", src: ['cpoc'] },
    { ic: 'drop', t: 'Check for anaemia', d: 'Heavy periods can cause low iron. Ask whether you need a blood test and treatment before surgery. It can make a real difference to recovery.', e: "Heavy periods can make you low in iron. Ask if you need a blood test before surgery.", src: ['cpoc', 'rcoa'] },
    { ic: 'calendar', t: 'Plan a longer recovery', d: 'Full recovery can take several weeks. Plan time off work, help at home and no heavy lifting, depending on the type of operation.', e: "It can take several weeks to get better. Plan time off work and help at home.", src: ['cpoc'] },
  ], check: [
    { id: 'y1', t: 'Ask whether I need a blood test for anaemia', w: 'Now' },
    { id: 'y2', t: 'Start pelvic floor exercises', w: 'Now' },
    { id: 'y3', t: 'Arrange several weeks of help with lifting and housework', w: 'Before' },
  ], qs: [
    { id: 'yq1', t: 'Which type of hysterectomy is recommended for me, and why?' },
    { id: 'yq2', t: 'Will my ovaries be removed, and what would that mean for me?' },
    { id: 'yq3', t: 'How long should I plan to be off work?' },
  ]},
  { id: 'other', n: 'Other planned surgery', s: 'General advice', tips: [
    { ic: 'doc', t: 'Ask for written information', d: "Ask your hospital for a patient leaflet about your specific operation. Many hospitals also run 'surgery schools' or prehab programmes.", e: "Ask your hospital for a leaflet about your operation. Ask if there is a class to help you get ready.", src: ['cpoc'] },
    { ic: 'phone', t: 'Keep in touch', d: 'Make sure you know who to contact at the hospital about your place on the list, and tell them if your health or circumstances change.', e: "Know who to call at the hospital. Tell them if your health or plans change.", src: ['cpoc'] },
  ], check: [
    { id: 'o1', t: 'Ask the hospital for a leaflet about my operation', w: 'Now' },
    { id: 'o2', t: "Ask whether there's a prehab programme or surgery school", w: 'Now' },
  ], qs: [
    { id: 'oq1', t: 'Is there a prehab programme or surgery school I can join?' },
  ]},
]

/** Easy-read version of the safety box. */
export const SAFETY_EASY = [
  'This page gives general tips. Always do what your hospital tells you.',
  'Do not stop or change your medicines unless a doctor, nurse or pharmacist tells you to.',
  'If you feel worse while you wait, call your GP or the hospital, or call NHS 111. In an emergency, call 999.',
]

export const procedureById = (id: string | null) => PROCEDURES.find((p) => p.id === id) ?? null
