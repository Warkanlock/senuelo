// Chapters that read well alone also get an address, title and description of their own.
// The linked exercises share one sample and stay together in guides.html.
export const guidePages = {
  javascript: {
    file:"javascript.html", title:"Encrypt and look up a field in JavaScript",
    description:"Encrypt a phone number in Node.js, store a reference with the order and fetch one packed record by its lookup token. Includes a runnable example."
  },
  permissions: {
    file:"postgresql-permissions.html", title:"Separate PostgreSQL permissions for encrypted fields",
    description:"Give a reporter and a messaging service separate PostgreSQL logins. Count sales without access to phone numbers, and send a text without seeing the amount."
  },
  "store-keys": {
    file:"branch-keys.html", title:"Keep branch keys and customer records apart",
    description:"Two branches each have a customer 42. Pick the database, key and field context from the signed-in worker, and reject a misrouted job before any lookup."
  },
  "independent-stores": {
    file:"separate-databases.html", title:"Use a separate encryption key for each database",
    description:"Encrypt a billing email in two SQLite databases with separate keys. Verify both reads, then swap the keys and check that both reads fail."
  },
  recovery: {
    file:"recover-a-key.html", title:"Recover an encryption key with two of three custodians",
    description:"Split a key backup among three custodians with Shamir shares. Restore access with two of them while one SQLite store is offline."
  },
  faq: {
    file:"faq.html", title:"Field encryption questions and answers",
    description:"What a database copy reveals, when to use Señuelo, how decoys affect storage and security, and what the alpha release still needs."
  }
} as const

export type GuidePage = keyof typeof guidePages
export const isGuidePage = (id?:string):id is GuidePage => !!id && Object.hasOwn(guidePages,id)
