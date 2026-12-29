import { isEmpty } from "@ember/utils";
import isEqual from "lodash.isequal";

import { parseDocument } from "@projectcaluma/ember-form/lib/parsers";

/**
 * Serializes a value into a comparable format, ignoring
 * falsey differences.
 *
 * @param {*} v
 * @returns {*}
 */
export function comparisonValue(v) {
  // ignore falsey differences.
  if (isEmpty(v)) {
    return null;
  }

  // compare arrays as sorted serialized strings.
  if (Array.isArray(v)) {
    return v.map(comparisonValue).toSorted().toString();
  }

  return v;
}

/**
 * Filters a table answer to a comparable format, dropping all
 * non-relevant fields for comparison.
 *
 * @param {*} answer
 * @returns {Object|null}
 */
export function filterTableAnswer(answer) {
  const v = { ...answer.node };
  if (isEmpty(v)) {
    return null;
  }

  // drop question object, but keep the slug for comparison.
  v.questionSlug = v.question?.slug ?? "";

  // drop all non-relevant fields for value comparison.
  delete v.__typename;
  delete v.historyId;
  delete v.historyDate;
  delete v.historyType;
  delete v.historyUserId;
  delete v.question;
  delete v.id;
  delete v.documentId;

  // flatten all remaining keys as comparable values.
  for (const key of Object.keys(v)) {
    v[key] = comparisonValue(v[key]);
  }

  return v;
}

/**
 * Creates an object that is suitable for comparison, filtering out
 * non-relevant fields and sorting answers by question slug.
 *
 * @param {Object} doc
 * @returns {Object}
 */
export function comparableDocument(doc) {
  return {
    answers: {
      edges: doc.answers.edges
        .map((answer) => ({
          node: filterTableAnswer(answer),
        }))
        .toSorted((a, b) => {
          return a.node.questionSlug.localeCompare(b.node.questionSlug);
        }),
    },
  };
}

/**
 * Compares two table documents for equality.
 *
 * @param {Object} docA
 * @param {Object} docB
 * @returns {Boolean}
 */
export function compareTableDocument(docA, docB) {
  return isEqual(comparableDocument(docA), comparableDocument(docB));
}

/**
 * Compares current and historical table values, returning
 * a list of documents with correct history types for diffing.
 *
 * @param {*} owner
 * @param {*} field
 * @param {*} value
 * @param {*} historicalValue
 * @returns a set of documents for comparison
 */
export function historicalTableValue(owner, field, value, historicalValue) {
  const Document = owner.factoryFor("caluma-model:document").class;

  const historicalById = new Map(historicalValue.map((row) => [row.id, row]));
  const currentIds = new Set(value.map((row) => row.id));
  const unmatched = historicalValue.filter((row) => !currentIds.has(row.id));

  function createRow(document, historicalDocument, historyType) {
    return new Document({
      raw: parseDocument({
        ...document,
        historicalAnswers: historicalDocument?.answers,
        historyType,
      }),
      parentDocument: field.document,
      historicalDocument: historicalDocument
        ? parseDocument(historicalDocument)
        : undefined,
      owner,
    });
  }

  const rows = value.map((document) => {
    const previous = historicalById.get(document.id);
    if (previous) {
      const unchanged = compareTableDocument(previous, document);
      return createRow(document, previous, unchanged ? "=" : "~");
    }

    // A table can be rebuilt with new IDs. Match each missing row only once
    // and never consume a row that still exists under its original ID.
    const index = unmatched.findIndex((row) =>
      compareTableDocument(row, document),
    );
    if (index !== -1) {
      const [replacement] = unmatched.splice(index, 1);
      return createRow(document, replacement, "=");
    }

    return createRow(document, undefined, "+");
  });

  return [...rows, ...unmatched.map((row) => createRow(row, row, "-"))];
}
