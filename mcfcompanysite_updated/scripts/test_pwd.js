const bcrypt = require('bcryptjs');
const hashes = [
  "$2b$10$WWVAVrIJii6ujVO.kKefQe1iHm1tfXYe9WyZyFv3z0ijx/trfPtjO", // admin
  "$2b$10$2yRE2ax5wIS4VkLIfw69f.4PkJTb6aMdUgp8HWhWT77iteLaEWdHK"  // kaleb
];
hashes.forEach(hash => {
  console.log(bcrypt.compareSync("password123", hash));
  console.log(bcrypt.compareSync("password", hash));
});
