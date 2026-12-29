import assert from "node:assert/strict";

type Item = {
  id: string;
};

export async function checkPagination(
  getPage: (query: string) => Promise<Response>
) {
  const response = await getPage("");

  assert.equal(response.status, 200);

  const all = (await response.json()) as Item[];

  assert.ok(all.length >= 2);

  const firstResponse = await getPage("?limit=1&offset=0");

  assert.equal(firstResponse.status, 200);

  const first = (await firstResponse.json()) as Item[];

  assert.equal(first.length, 1);
  assert.equal(first[0]!.id, all[0]!.id);

  const secondResponse = await getPage("?limit=1&offset=1");

  assert.equal(secondResponse.status, 200);

  const second = (await secondResponse.json()) as Item[];

  assert.equal(second.length, 1);
  assert.equal(second[0]!.id, all[1]!.id);

  assert.notEqual(first[0]!.id, second[0]!.id);

  const limitResponse = await getPage("?limit=2");

  assert.equal(limitResponse.status, 200);

  const limited = (await limitResponse.json()) as Item[];

  assert.deepEqual(
    limited.map(item => item.id),
    all.slice(0, 2).map(item => item.id)
  );

  const offsetResponse = await getPage("?offset=1");

  assert.equal(offsetResponse.status, 200);

  const skipped = (await offsetResponse.json()) as Item[];

  assert.deepEqual(
    skipped.map(item => item.id),
    all.slice(1, 101).map(item => item.id)
  );

  const emptyResponse = await getPage(`?limit=2&offset=${all.length}`);

  assert.equal(emptyResponse.status, 200);
  assert.deepEqual(await emptyResponse.json(), []);

  const invalidQueries = [
    "?limit=0",
    "?limit=101",
    "?offset=-1",
    "?offset=100001",
    "?limit=abc",
    "?limit=2.5",
    "?limit=1&limit=2"
  ];

  for (const query of invalidQueries) {
    const invalid = await getPage(query);

    assert.equal(invalid.status, 400, query);
  }
}