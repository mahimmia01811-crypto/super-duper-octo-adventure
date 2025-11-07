const firebaseConfig = {
    apiKey: "AIzaSyDEGV1gI1SJHod5jOh6cbGjfT6iSy5dJeM",
    authDomain: "hrshop-7d8d8.firebaseapp.com",
    projectId: "hrshop-7d8d8",
    storageBucket: "hrshop-7d8d8.firebasestorage.app",
    messagingSenderId: "293844713575",
    appId: "1:293844713575:web:eaf68ca121180e6fae14c2",
    measurementId: "G-Q1F1NDHYST"
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const storage = firebase.storage();
const analytics = firebase.analytics();

// Enable offline persistence
db.enablePersistence().catch((err) => {
    if (err.code == 'failed-precondition') {
        console.log('Multiple tabs open');
    } else if (err.code == 'unimplemented') {
        console.log('Browser doesn\'t support persistence');
    }
});