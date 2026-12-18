// Why: Expo writes expo-env.d.ts on `expo start` and it is git-ignored, so a
// fresh checkout (CI) would not know `import '*.css'`. TypeScript 6 also
// loads no global types by default; this keeps the type check reproducible.
/// <reference types="expo/types" />
