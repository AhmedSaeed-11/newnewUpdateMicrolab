import { sendPasswordResetEmail, signOut } from "firebase/auth";
import { auth } from "./firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
} from "firebase/auth";
import { getBlockedAccountByEmail, createNotification } from "./db";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "./firebase";

const googleProvider = new GoogleAuthProvider();

export async function registerUser(email, password, fullname) {
  try {
    const blocked = await getBlockedAccountByEmail(email);
    if (blocked?.blocked) {
      return { success: false, error: blocked.message || "This account has been disabled by the admin.", blocked: true };
    }

    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    if (fullname) {
      await updateProfile(user, { displayName: fullname });
    }

    const now = new Date().toISOString();
    const nowMs = Date.now();
    await setDoc(
      doc(db, "users", user.uid),
      {
        uid: user.uid,
        email: user.email || email,
        fullname: fullname || user.displayName || (email ? email.split("@")[0] : "User"),
        notificationBaselineMs: nowMs,
        createdAtMs: nowMs,
        createdAt: now,
        updatedAt: now,
      },
      { merge: true }
    );

    await createNotification({
      audience: "user",
      targetUid: user.uid,
      targetEmail: user.email || email,
      type: "welcome",
      title: "Welcome to MicroLab",
      message: "Welcome to the AR Microcontroller Learning Platform. Start exploring courses and enjoy your interactive learning journey.",
      actionPath: "/personaldevelopment",
      actionLabel: "Explore courses",
      sourceId: user.uid,
      createdBy: "system",
    });

    return { success: true, user };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function loginUser(email, password) {
  try {
    const blocked = await getBlockedAccountByEmail(email);
    if (blocked?.blocked) {
      return { success: false, error: blocked.message || "This account has been disabled by the admin.", blocked: true };
    }

    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return { success: true, user: userCredential.user };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function googleLogin() {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const blocked = await getBlockedAccountByEmail(result.user?.email);

    if (blocked?.blocked) {
      await signOut(auth);
      return { success: false, error: blocked.message || "This account has been disabled by the admin.", blocked: true };
    }

    const userRef = doc(db, "users", result.user.uid);
    const userSnap = await getDoc(userRef).catch(() => null);
    if (!userSnap?.exists?.()) {
      const now = new Date().toISOString();
      const nowMs = Date.now();
      await setDoc(
        userRef,
        {
          uid: result.user.uid,
          email: result.user.email || "",
          fullname: result.user.displayName || result.user.email?.split("@")[0] || "User",
          photoURL: result.user.photoURL || "",
          notificationBaselineMs: nowMs,
          createdAtMs: nowMs,
          createdAt: now,
          updatedAt: now,
        },
        { merge: true }
      );

      await createNotification({
        audience: "user",
        targetUid: result.user.uid,
        targetEmail: result.user.email || "",
        type: "welcome",
        title: "Welcome to MicroLab",
        message: "Welcome to the AR Microcontroller Learning Platform. Start exploring courses and enjoy your interactive learning journey.",
        actionPath: "/personaldevelopment",
        actionLabel: "Explore courses",
        sourceId: result.user.uid,
        createdBy: "system",
      });
    }

    return { success: true, user: result.user };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export async function resetPassword(email) {
  try {
    await sendPasswordResetEmail(auth, email);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}