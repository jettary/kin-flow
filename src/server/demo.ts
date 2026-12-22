import { randomUUID } from 'node:crypto';
import type { Database } from './db';
import { createFamily, invite, join, mutate } from './service';
import { categoryTemplates, sourceTemplates, type User } from '../lib/model';
import { localDate, shiftMonth } from '../lib/money';
const HISTORY_MONTHS = 6;
export async function seedDemo(db: Database): Promise<User> {
  const id = randomUUID();
  const user: User = { id, name: 'Alex Morgan' };
  await db.query('INSERT INTO users(id,google_id,name) VALUES($1,$2,$3)', [
    id,
    'demo-' + id,
    user.name,
  ]);
  const family = await createFamily(db, user, {
    name: 'The Morgan family',
    currency: 'GEL',
    timezone: 'Asia/Tbilisi',
    templates: [...categoryTemplates, ...sourceTemplates].map((t) => t[0]),
  });
  const today = localDate(family.timezone),
    month = today.slice(0, 7),
    openingDate = shiftMonth(month, -HISTORY_MONTHS) + '-01';
  await db.query('UPDATE families SET created_at=$1 WHERE id=$2', [
    shiftMonth(month, -HISTORY_MONTHS - 1) + '-08T12:00:00Z',
    family.id,
  ]);
  await db.query('INSERT INTO exchange_rates(id,data) VALUES(1,$1) ON CONFLICT(id) DO NOTHING', [
    JSON.stringify({
      date: today,
      fetchedAt: new Date().toISOString(),
      provider: 'Illustrative demo rates',
      rates: { USD: '1', GEL: '2.70', EUR: '0.92', GBP: '0.77', JPY: '145' },
    }),
  ]);
  await db.query(
    "INSERT INTO rate_snapshots(fetched_at,data) SELECT data->>'fetchedAt',data FROM exchange_rates ON CONFLICT DO NOTHING",
  );
  const save = async (command: string, input: Record<string, unknown>) =>
    mutate(db, user, family.id, { id: randomUUID(), command, input });
  const card = (
    await save('entity.save', {
      kind: 'account',
      name: 'Everyday card',
      icon: 'card',
      currency: 'GEL',
      accountType: 'Card',
      bank: 'Bank of Georgia',
      openingBalance: '2400',
      openingDate,
      included: true,
    })
  ).id;
  const cash = (
    await save('entity.save', {
      kind: 'account',
      name: 'Cash wallet',
      icon: 'wallet',
      currency: 'GEL',
      accountType: 'Cash',
      openingBalance: '1350',
      openingDate,
      included: true,
    })
  ).id;
  const savings = (
    await save('entity.save', {
      kind: 'account',
      name: 'Rainy day fund',
      icon: 'landmark',
      currency: 'GEL',
      accountType: 'Deposit',
      bank: 'TBC Bank',
      openingBalance: '3000',
      openingDate,
      included: false,
    })
  ).id;
  const euro = (
    await save('entity.save', {
      kind: 'account',
      name: 'Euro travel card',
      icon: 'card',
      currency: 'EUR',
      accountType: 'Card',
      openingBalance: '240',
      openingDate,
      included: true,
    })
  ).id;
  const personal = (
    await save('entity.save', {
      kind: 'account',
      name: 'My personal card',
      icon: 'card',
      currency: 'USD',
      accountType: 'Card',
      openingBalance: '650',
      openingDate,
      included: true,
      ownerId: id,
    })
  ).id;
  const labels = (
    await db.query<{ id: string; data: { name: string }; kind: string }>(
      'SELECT id,data,kind FROM entities WHERE family_id=$1',
      [family.id],
    )
  ).rows;
  const label = (name: string) => labels.find((l) => l.data.name === name)!.id;
  for (const [name, limit] of [
    ['Groceries', '900'],
    ['Restaurants', '400'],
    ['Transport', '250'],
    ['Shopping', '500'],
    ['Rent', '1500'],
  ])
    await save('budget.save', { categoryId: label(name), limit, currency: 'GEL' });
  await save('transaction.save', {
    type: 'income',
    accountId: card,
    categoryId: label('Salary'),
    amount: '5800',
    currency: 'GEL',
    date: month + '-01',
    comment: 'September salary'.replace(
      'September',
      new Date(today + 'T12:00:00Z').toLocaleString('en', { month: 'long' }),
    ),
    tags: [],
  });
  const entries = [
    ['Rent', '1450', 'Our home', 'home'],
    ['Groceries', '186.40', 'Weekly groceries · Carrefour', 'essentials'],
    ['Restaurants', '72', 'Saturday brunch', 'weekend'],
    ['Transport', '48.50', 'Fuel stop', 'car'],
    ['Groceries', '124.80', 'Market & fresh produce', 'essentials'],
    ['Shopping', '189', 'A little something for home', 'home'],
    ['Restaurants', '64', 'Dinner with the family', 'family'],
    ['Groceries', '98.60', 'The neighbourhood grocery', 'essentials'],
  ];
  for (let i = 0; i < entries.length; i++) {
    const [category, amount, comment, tag] = entries[i];
    const day = Math.max(1, +today.slice(8) - (entries.length - 1 - i));
    await save('transaction.save', {
      type: 'expense',
      accountId: i === 3 ? cash : card,
      categoryId: label(category),
      amount,
      currency: 'GEL',
      date: `${month}-${String(day).padStart(2, '0')}`,
      comment,
      tags: [tag],
    });
  }
  const privateCategory = (
    await save('entity.save', {
      kind: 'expense',
      name: 'Coffee & little things',
      icon: 'coffee',
      ownerId: id,
    })
  ).id;
  await save('transaction.save', {
    type: 'expense',
    accountId: personal,
    categoryId: privateCategory,
    amount: '12.50',
    currency: 'USD',
    date: today,
    comment: 'A quiet coffee break',
    tags: ['coffee'],
  });
  // A partner, so the demo shows what stays private between two people.
  const sam: User = { id: randomUUID(), name: 'Sam Morgan' };
  await db.query('INSERT INTO users(id,google_id,name) VALUES($1,$2,$3)', [
    sam.id,
    'demo-' + sam.id,
    sam.name,
  ]);
  await join(db, sam.id, (await invite(db, id, family.id, {})).code);
  const saveSam = (command: string, input: Record<string, unknown>) =>
    mutate(db, sam, family.id, { id: randomUUID(), command, input });
  const samCard = (
    await saveSam('entity.save', {
      kind: 'account',
      name: 'Sam’s card',
      icon: 'card',
      currency: 'GEL',
      accountType: 'Card',
      openingBalance: '500',
      openingDate,
      included: true,
      ownerId: sam.id,
    })
  ).id;

  const spend = (accountId: string, category: string, amount: string, date: string, note: string) =>
    save('transaction.save', {
      type: 'expense',
      accountId,
      categoryId: category,
      amount,
      currency: accountId === personal ? 'USD' : 'GEL',
      date,
      comment: note,
    });
  // Money in and between accounts, repeated every month.
  const monthly = async (m: string, day: (d: number) => string, euros: string) => {
    await saveSam('transaction.save', {
      type: 'income',
      accountId: samCard,
      categoryId: label('Salary'),
      amount: '3900',
      currency: 'GEL',
      date: day(2),
      comment: 'Sam’s salary',
    });
    await saveSam('transaction.save', {
      type: 'transfer',
      accountId: samCard,
      toAccountId: card,
      amount: '1500',
      currency: 'GEL',
      date: day(3),
      comment: 'Sam’s share of the household',
    });
    await save('transaction.save', {
      type: 'income',
      accountId: personal,
      categoryId: label('Freelance'),
      amount: '420',
      currency: 'USD',
      date: day(5),
      comment: 'Design project',
    });
    await save('transaction.save', {
      type: 'transfer',
      accountId: personal,
      toAccountId: euro,
      amount: '100',
      currency: 'USD',
      toAmount: euros,
      date: day(6),
      comment: `Exchange for the trip · ${m}`,
    });
  };
  await monthly(
    month,
    (d) => `${month}-${String(Math.min(d, +today.slice(8))).padStart(2, '0')}`,
    '92.40',
  );

  const factors = [1, 0.92, 1.08, 0.95, 1.12, 0.9];
  const euroRates = ['91.80', '93.10', '90.60', '92.70', '91.20', '93.50'];
  for (let n = 1; n <= HISTORY_MONTHS; n++) {
    const m = shiftMonth(month, -n),
      day = (d: number) => `${m}-${String(d).padStart(2, '0')}`,
      vary = (amount: number) => (amount * factors[n - 1]).toFixed(2);
    await save('transaction.save', {
      type: 'income',
      accountId: card,
      categoryId: label('Salary'),
      amount: '5800',
      currency: 'GEL',
      date: day(1),
      comment: 'Monthly salary',
    });
    await monthly(m, day, euroRates[n - 1]);
    await spend(card, label('Rent'), '1450', day(1), 'Our home');
    await spend(card, label('Utilities'), vary(210), day(8), 'Electricity and water');
    await spend(card, label('Groceries'), vary(310), day(4), 'Big monthly shop');
    await spend(card, label('Groceries'), vary(165), day(12), 'Market & fresh produce');
    await spend(cash, label('Groceries'), vary(95), day(21), 'Bakery and greengrocer');
    await spend(card, label('Restaurants'), vary(118), day(10), 'Dinner out');
    await spend(cash, label('Restaurants'), vary(56), day(24), 'Sunday lunch');
    await spend(card, label('Transport'), vary(140), day(15), 'Fuel');
    const shopping = await spend(card, label('Shopping'), vary(260), day(18), 'Home and clothes');
    if (n === 2)
      await save('transaction.save', {
        type: 'refund',
        originalId: shopping.id,
        amount: '60',
        currency: 'GEL',
        date: day(23),
        comment: 'Returned a lamp',
      });
    await spend(personal, privateCategory, vary(38), day(14), 'Coffee beans and a book');
    await save('transaction.save', {
      type: 'transfer',
      accountId: card,
      toAccountId: savings,
      amount: '4200',
      currency: 'GEL',
      date: day(26),
      comment: 'Put aside',
    });
  }
  // Budgets reach back over the history, so past months show their pace too.
  await db.query(
    "UPDATE entities SET data=jsonb_set(data,'{effectiveMonth}',to_jsonb($1::text)) WHERE family_id=$2 AND kind='budget'",
    [openingDate.slice(0, 7), family.id],
  );
  return user;
}
