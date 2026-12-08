import React, { useState, useRef } from "react";
import { Box, Flex, Text, Input, Button, Badge } from "@chakra-ui/react";
import { FiCheck, FiX } from "react-icons/fi";
import { speak } from "../../../shared/utils/speech.js";
import SpeakButton from "../../../shared/components/SpeakButton.jsx";
import { calcQualityByTime } from "../../../shared/utils/calcQualityByTime.js";
import { checkAnswer } from "../../../shared/utils/checkAnswer.js";
import StudyTimer from "./StudyTimer.jsx";

// Tạo câu ví dụ với ô trống thay thế từ cần điền
const createBlankSentence = (example, english) => {
    if (!example) return null;
    const escaped = String(english || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    return example.replace(regex, "______");
};

const LEVEL_COLORS = ["gray", "orange", "yellow", "blue", "purple", "green"];

const FillInBlank = ({ word, onAnswer, existingAnswer }) => {
    const [input, setInput] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [correct, setCorrect] = useState(false);
    const [quality, setQuality] = useState(null);
    const [finalTimeMs, setFinalTimeMs] = useState(0);
    const isFirstRender = React.useRef(true);
    const inputRef = useRef(null);
    const startTimeRef = useRef(Date.now());

    const srsLevel = word?.srs?.level ?? 0;
    const srsStatus = word?.srs?.status ?? "NEW";

    const synonymsStr = Array.isArray(word?.synonyms) ? word.synonyms.flatMap(s => typeof s === 'string' ? s.split(',') : s).map(x => String(x).trim()).filter(Boolean).join(', ') : (typeof word?.synonyms === 'string' ? word.synonyms.trim() : '');
    const antonymsStr = Array.isArray(word?.antonyms) ? word.antonyms.flatMap(a => typeof a === 'string' ? a.split(',') : a).map(x => String(x).trim()).filter(Boolean).join(', ') : (typeof word?.antonyms === 'string' ? word.antonyms.trim() : '');

    React.useEffect(() => {
        if (!word?.example) return;

        // Check user preference
        const autoPlay = localStorage.getItem('pref-autoplay-voice') !== 'false';
        if (!autoPlay) return;

        const timer = setTimeout(() => {
            speak(word.example);
        }, isFirstRender.current ? 500 : 300);
        isFirstRender.current = false;
        return () => clearTimeout(timer);
    }, [word?._id]);

    // Reset when card changes
    React.useEffect(() => {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        setInput("");
        setSubmitted(false);
        setCorrect(false);
        setQuality(null);
        setFinalTimeMs(0);
        startTimeRef.current = Date.now();
        setTimeout(() => inputRef.current?.focus(), 100);
    }, [word?._id]);

    const blankSentence = createBlankSentence(word.example, word.english)
        || `What is the English word for "${word.vietnamese}"?`;

    const handleSubmit = () => {
        const elapsed = Date.now() - startTimeRef.current;
        const isCorrect = checkAnswer(input, word.english);
        const q = calcQualityByTime(isCorrect, elapsed);
        setFinalTimeMs(elapsed);
        setQuality(q);
        setCorrect(isCorrect);
        setSubmitted(true);
    };

    const handleNext = () => {
        onAnswer(word.cardId, quality ?? "AGAIN", { isCorrect: correct, timeMs: finalTimeMs });
    };

    React.useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.altKey || e.metaKey) return;

            if (!e.ctrlKey && (e.key === "1" || e.code === "Digit1")) {
                e.preventDefault();
                speak(word.english);
                return;
            }

            if (!e.ctrlKey && (e.key === "2" || e.code === "Digit2")) {
                e.preventDefault();
                if (word.example) speak(word.example);
                return;
            }

            if (e.key === "Control") {
                e.preventDefault();
                if (word.example) speak(word.example);
                return;
            }

            if (!e.ctrlKey && e.key === "Enter") {
                if (submitted) {
                    e.preventDefault();
                    handleNext();
                } else if (e.target === inputRef.current && input.trim()) {
                    e.preventDefault();
                    handleSubmit();
                }
                return;
            }

            if (!e.ctrlKey && submitted && e.code === "Space") {
                e.preventDefault();
                handleNext();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [submitted, correct, word?._id, input]);

    return (
        <Flex direction="column" align="center" w="full" maxW="620px" mx="auto" gap={6}>
            <Box
                bg="bg.panel"
                borderRadius="3xl"
                borderWidth="1px"
                borderColor="border.muted"
                shadow="lg"
                p={10}
                w="full"
                textAlign="center"
                position="relative"
            >
                <Flex position="absolute" top={4} left={4} gap={2}>
                    {srsStatus === "NEW" ? (
                        <Badge colorPalette="cyan" variant="solid" fontSize="xs" px={2} borderRadius="md">
                            ✨ TỪ MỚI
                        </Badge>
                    ) : (
                        <Flex gap={2}>
                            <Badge colorPalette="orange" variant="solid" fontSize="xs" px={2} borderRadius="md">
                                🔥 CẦN ÔN TẬP
                            </Badge>
                            <Badge
                                colorPalette={LEVEL_COLORS[srsLevel]}
                                variant="subtle"
                                fontSize="xs"
                                px={2}
                                borderRadius="md"
                                fontWeight="bold"
                            >
                                Level {srsLevel}
                            </Badge>
                        </Flex>
                    )}
                </Flex>

                <Flex position="absolute" top={4} right={4} gap={2} align="center">
                    <StudyTimer startTime={startTimeRef.current} isRunning={!submitted} stoppedTimeMs={finalTimeMs} />
                </Flex>

                <Flex align="center" justify="center" gap={3} mb={6}>
                    <Text color="fg.muted" fontSize="xs" textTransform="uppercase" letterSpacing="wider">
                        Điền từ còn thiếu
                    </Text>
                    {word.example && (
                        <SpeakButton text={word.example} lang="en-US" size="xs" label="Nghe lại câu ví dụ" />
                    )}
                </Flex>
                <Text fontSize="xl" fontWeight="medium" mb={8} lineHeight="tall">
                    {blankSentence.split("______").map((part, i, arr) => (
                        <React.Fragment key={i}>
                            {part}
                            {i < arr.length - 1 && (
                                <Box
                                    as="span"
                                    display="inline-block"
                                    minW="100px"
                                    borderBottomWidth="2px"
                                    borderColor={submitted ? (correct ? "green.400" : "red.400") : "blue.400"}
                                    mx={1}
                                    px={2}
                                    color={submitted ? (correct ? "green.500" : "red.500") : "fg"}
                                    fontWeight="bold"
                                >
                                    {submitted ? word.english : (input || " ")}
                                </Box>
                            )}
                        </React.Fragment>
                    ))}
                </Text>

                {!submitted ? (
                    <Flex gap={3} justify="center">
                        <Input
                            ref={inputRef}
                            placeholder="Gõ từ tiếng Anh..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            maxW="280px"
                            textAlign="center"
                            fontSize="lg"
                            fontWeight="medium"
                            borderRadius="xl"
                        />
                        <Button colorPalette="blue" onClick={handleSubmit} disabled={!input.trim()}>
                            Kiểm tra
                        </Button>
                    </Flex>
                ) : (
                    <Flex direction="column" align="center" gap={4}>
                        <Flex
                            align="center" gap={2} px={5} py={3} borderRadius="xl"
                            bg={correct ? "green.50" : "red.50"}
                            _dark={{ bg: correct ? "green.900/30" : "red.900/30" }}
                            flexDirection="column"
                        >
                            <Flex align="center" gap={2}>
                                {correct ? <FiCheck color="var(--chakra-colors-green-500)" /> : <FiX color="var(--chakra-colors-red-500)" />}
                                <Text fontWeight="bold" color={correct ? "green.600" : "red.600"}>
                                    {correct ? "Chính xác! 🎉" : `Đáp án đúng: ${word.english}`}
                                </Text>
                            </Flex>
                            {/* Quality badge */}
                            {quality && (
                                <Badge
                                    colorPalette={quality === "EASY" ? "green" : quality === "GOOD" ? "blue" : quality === "HARD" ? "orange" : "red"}
                                    variant="solid" px={3} py={1} borderRadius="lg" fontSize="xs" fontWeight="bold"
                                >
                                    {quality === "EASY" ? "⚡ EASY — Rất nhanh" : quality === "GOOD" ? "👍 GOOD" : quality === "HARD" ? "😓 HARD — Hơi chậm" : "🔁 AGAIN — Quá chậm / Sai"}
                                </Badge>
                            )}
                        </Flex>
                        {word.vietnamese && (
                            <Text color="fg.muted" fontSize="sm">Nghĩa: {word.vietnamese}</Text>
                        )}
                        {(synonymsStr || antonymsStr) && (
                            <Flex gap={2} align="center" justify="center" flexWrap="wrap" fontSize="xs" mt={1}>
                                {synonymsStr && (
                                    <Badge colorPalette="teal" variant="subtle" px={2.5} py={0.5} borderRadius="md">
                                        ≈ Đồng nghĩa: {synonymsStr}
                                    </Badge>
                                )}
                                {antonymsStr && (
                                    <Badge colorPalette="pink" variant="subtle" px={2.5} py={0.5} borderRadius="md">
                                        ≠ Trái nghĩa: {antonymsStr}
                                    </Badge>
                                )}
                            </Flex>
                        )}
                        <Button colorPalette={correct ? "green" : "blue"} onClick={handleNext} mt={2}>
                            Từ tiếp theo →
                        </Button>
                    </Flex>
                )}
            </Box>
        </Flex>
    );
};

export default FillInBlank;
