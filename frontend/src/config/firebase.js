import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBrHbo6c-qS5UlpeRFpG212VNVp5L99MgU",
  authDomain: "clausewise-30aa2.firebaseapp.com",
  projectId: "clausewise-30aa2",
  storageBucket: "clausewise-30aa2.firebasestorage.app",
  messagingSenderId: "962206601277",
  appId: "1:962206601277:web:c7255f9622d2465daf5a54",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
