import fs from 'fs';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const auth = getAuth(app);

async function test() {
  try {
    const res = await createUserWithEmailAndPassword(auth, 'test@example.com', 'testpassword');
    console.log("Success:", res.user.uid);
  } catch (e) {
    console.log("Error:", e.code, e.message);
  }
  process.exit(0);
}
test();
