import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage"; // Firebase Storage handles uploaded files and media.

const firebaseConfig = {
  apiKey: "AIzaSyC3jhP3kDLXJMiKGieHaRD31s_WRGlC7ic",
  authDomain: "board-lab.firebaseapp.com",
  projectId: "board-lab",
  storageBucket: "board-lab.firebasestorage.app",
  messagingSenderId: "768711763829",
  appId: "1:768711763829:web:1fec80029c9ea93bcc553c",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app); // Export Storage so the app can upload and read files.