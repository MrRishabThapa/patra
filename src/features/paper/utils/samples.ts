/** Filled examples for the preview box in the template picker. */
import { newContent } from '../../../core/domain/templates';
import type { Content, TemplateType } from '../../../core/domain/types';

const fill = <T extends { id: string }>(rows: T[], patches: Partial<T>[]): T[] => patches.map((p, i) => ({ ...rows[0], ...p, id: `s${i}` }));

export function sample(type: TemplateType): Content {
  const c = newContent(type);
  switch (c.type) {
    case 'passage':
      c.data.passage = 'नेपाल प्राकृतिक सुन्दरताले भरिएको देश हो। यहाँ हिमाल, पहाड र तराई छन्।';
      c.data.subs = fill(c.data.subs, [{ text: 'नेपाल कस्तो देश हो?' }, { text: 'नेपालमा के के छन्?' }]);
      break;
    case 'poem':
      c.data.passage = 'हे वीर हिँड, अघि बढ\nदेशलाई माया गर';
      c.data.subs = fill(c.data.subs, [{ text: 'कविले कसलाई सम्बोधन गरेका छन्?', marks: 2 }]);
      break;
    case 'matching':
      c.data.pairs = fill(c.data.pairs, [{ a: 'हिमाल', b: 'पर्वत' }, { a: 'नदी', b: 'सरिता' }, { a: 'सूर्य', b: 'घाम' }]);
      break;
    case 'blanks':
      c.data.bank = ['विद्यालय', 'किताब'];
      c.data.sentences = fill(c.data.sentences, [{ text: 'म ▁▁▁ जान्छु।' }, { text: 'ऊ ▁▁▁ पढ्छ।' }]);
      break;
    case 'mcq':
      c.data.items = fill(c.data.items, [{ text: 'नेपालको राजधानी कुन हो?', options: ['पोखरा', 'काठमाडौँ', 'विराटनगर', 'बुटवल'] }]);
      break;
    case 'truefalse':
      c.data.items = fill(c.data.items, [{ text: 'सगरमाथा नेपालमा पर्दछ।' }, { text: 'सूर्य पश्चिमबाट उदाउँछ।' }]);
      break;
    case 'correction':
      c.data.items = fill(c.data.items, [{ text: 'बिद्यालय हाम्रो ज्ञानको मन्दीर हो।' }]);
      break;
    case 'identify':
      c.data.text = 'सानो बालक बिस्तारै हिँड्छ।';
      c.data.underlines = [[0, 4], [11, 18]];
      break;
    case 'transform':
      c.data.items = fill(c.data.items, [{ text: 'म भात खान्छु।', hint: 'अज्ञात भूतकालमा' }]);
      break;
    case 'short':
      c.data.items = fill(c.data.items, [{ text: 'कविताको मुख्य भाव के हो?' }, { text: 'लेखकले के सन्देश दिएका छन्?' }]);
      break;
    case 'long':
      c.data.text = '“परिश्रम नै सफलताको कडी हो।” यस भनाइलाई पुष्टि गर्नुहोस्।';
      c.data.marks = 4;
      break;
    case 'writing':
      c.data.topics = fill(c.data.topics, [{ text: 'वातावरण संरक्षण' }, { text: 'मेरो देश' }]);
      c.data.marks = 8;
      break;
    case 'custom':
      c.data.body = 'तपाईंले चाहेको प्रश्न यहाँ लेख्न सकिन्छ।';
      c.data.marks = 2;
      break;
  }
  return c;
}
