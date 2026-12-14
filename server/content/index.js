import stage1 from "./stage1.js";
import stage2 from "./stage2.js";
import stage3 from "./stage3.js";
import stage4 from "./stage4.js";
import stage5 from "./stage5.js";
import stage6 from "./stage6.js";
import stage7 from "./stage7.js";

const rawStages = [stage1, stage2, stage3, stage4, stage5, stage7, stage6];

let questionCounter = 0;

function seededShuffle(items, seedText) {
  let seed = 2166136261;
  for (const character of seedText) {
    seed ^= character.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  const next = () => {
    seed += 0x6d2b79f5;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(next() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function balancedQuiz(lesson) {
  return (lesson.quiz || []).map((question) => {
    const target = questionCounter % question.options.length;
    questionCounter += 1;
    const correct = question.options[question.answer];
    const distractors = seededShuffle(
      question.options.filter((_, index) => index !== question.answer),
      `${lesson.id}:${question.q}`,
    );
    const options = [...distractors];
    options.splice(target, 0, correct);
    return { ...question, options, answer: target };
  });
}

export const stages = rawStages.map((stage) => ({
  ...stage,
  lessons: stage.lessons.map((lesson) => {
    const prepared = {
      ...lesson,
      stageId: stage.id,
      stageTitle: stage.title,
      stageColor: stage.color,
    };
    prepared.quiz = balancedQuiz(prepared);
    return prepared;
  }),
}));

export const lessons = stages.flatMap((stage) => stage.lessons);

export const lessonById = new Map(lessons.map((lesson) => [lesson.id, lesson]));
export const lessonOrder = new Map(lessons.map((lesson, index) => [lesson.id, index]));

export const totalLessons = lessons.length;
export const totalMinutes = lessons.reduce((sum, lesson) => sum + (lesson.duration || 0), 0);

export function lessonSummary(lesson) {
  return {
    id: lesson.id,
    stageId: lesson.stageId,
    stageTitle: lesson.stageTitle,
    stageColor: lesson.stageColor,
    title: lesson.title,
    subtitle: lesson.subtitle,
    duration: lesson.duration,
    level: lesson.level,
    objectives: lesson.objectives,
    cardCount: lesson.cards?.length || 0,
    quizCount: lesson.quiz?.length || 0,
  };
}

export function stageSummary(stage) {
  return {
    id: stage.id,
    title: stage.title,
    tagline: stage.tagline,
    description: stage.description,
    level: stage.level,
    color: stage.color,
    icon: stage.icon,
    lessonCount: stage.lessons.length,
    minutes: stage.lessons.reduce((sum, lesson) => sum + (lesson.duration || 0), 0),
  };
}
