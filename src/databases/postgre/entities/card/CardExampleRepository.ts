import Table, { PgTransaction } from '../Table';
import { Query } from '../../index';
import { DELETE_CARD_EXAMPLES, INSERT_CARD_EXAMPLES } from './CardExampleRepositoryQueries';

function uniqueSentences(sentences: string[]): string[] {
  return [...new Set(sentences.map((sentence) => sentence.trim()).filter(Boolean))];
}

export class CardExampleRepository extends Table {
  async deleteByCardSub(cardSub: string) {
    const query: Query = {
      name: 'deleteCardExamplesByCardSub',
      text: DELETE_CARD_EXAMPLES,
      values: [cardSub],
    };

    return this.updateItems(query);
  }

  async createMany(params: { cardSub: string; sentences: string[] }) {
    const sentences = uniqueSentences(params.sentences);
    if (!sentences.length) return [];

    const query: Query = {
      name: 'createCardExamples',
      text: INSERT_CARD_EXAMPLES,
      values: [params.cardSub, sentences],
    };

    return this.insertItem<number>(query);
  }

  async createManyTx(
    tx: PgTransaction,
    params: { cardSub: string; sentences: string[] }
  ): Promise<void> {
    const sentences = uniqueSentences(params.sentences);
    if (!sentences.length) return;

    await tx.query({
      name: 'createCardExamplesTx',
      text: INSERT_CARD_EXAMPLES,
      values: [params.cardSub, sentences],
    });
  }
}

export default new CardExampleRepository();
