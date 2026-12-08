import React, { useState, useEffect, useRef } from "react";
import { Box, Flex, Text, Input, Button, Badge, Icon, VStack } from "@chakra-ui/react";
import { FiCheck, FiX, FiHeadphones, FiHelpCircle } from "react-icons/fi";
import { speak } from "../../../shared/utils/speech.js";
import { calcQualityByTime } from "../../../shared/utils/calcQualityByTime.js";
import { checkAnswer } from "../../../shared/utils/checkAnswer.js";
import StudyTimer from "./StudyTimer.jsx";

const ListenType = ({ word, onAnswer }) => {
    const synonymsStr = Array.isArray(word?.synonyms) ? word.synonyms.flatMap(s => typeof s === 'string' ? s.split(',') : s).map(x => String(x).trim()).filter(Boolean).join(', ') : (typeof word?.synonyms === 'string' ? word.synonyms.trim() : '');
    const antonymsStr = Array.isArray(word?.antonyms) ? word.antonyms.flatMap(a => typeof a === 'string' ? a.split(',') : a).map(x => String(x).trim()).filter(Boolean).join(', ') : (typeof word?.antonyms === 'string' ? word.antonyms.trim() : '');

    const [input, setInput] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [correct, setCorrect] = useState(false);
    const [quality, setQuality] = useState(null);
    const [finalTimeMs, setFinalTimeMs] = useState(0);
    const [hintLevel, setHintLevel] = useState(0);
    const inputRef = useRef(null);
    const startTimeRef = useRef(Date.now());

    // Auto-play sound on load
    useEffect(() => {
        const timer = setTimeout(() => {
            speak(word.english);
        }, 600);
        return () => clearTimeout(timer);
    }, [word?._id]);

    // Reset when word changes
    useEffect(() => {
        // Cancel any lingering speech from previous word
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        setInput("");
        setSubmitted(false);
        setCorrect(false);
        setQuality(null);
        setFinalTimeMs(0);
        setHintLevel(0);
        startTimeRef.current = Date.now();
        setTimeout(() => inputRef.current?.focus(), 100);
    }, [word?._id]);

    const handleSubmit = () => {
        if (!input.trim() || submitted) return;
        const elapsed = Date.now() - startTimeRef.current;
        const isCorrect = checkAnswer(input, word.english);
        let q = calcQualityByTime(isCorrect, elapsed);
        // Dùng hint giới hạn tối đa GOOD
        if (hintLevel > 0 && q === "EASY") q = "GOOD";
        setFinalTimeMs(elapsed);
        setQuality(q);
        setCorrect(isCorrect);
        setSubmitted(true);
    };

    const handleNext = () => {
        onAnswer(word.cardId, quality ?? "AGAIN", { isCorrect: correct, timeMs: finalTimeMs });
    };

    const handleHint = () => {
        if (hintLevel < word.english.length) setHintLevel(v => v + 1);
    };

    // Keyboard shortcuts
    useEffect(() => {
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
            if (e.key === "Control") { e.preventDefault(); speak(word.english); }
            if ((e.code === "Space" || e.key === " ") && e.ctrlKey) { e.preventDefault(); handleHint(); }
            if (!e.ctrlKey && e.key === "Enter") {
                if (submitted) {
                    e.preventDefault();
                    handleNext();
                } else if (e.target === inputRef.current && input.trim()) {
                    e.preventDefault();
                    handleSubmit();
                }
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [word, input, submitted, hintLevel, correct]);

    const getHintText = () => {
        if (hintLevel >= 1) {
            return word.english.split("").map((l, i) => (i < hintLevel ? l : "_")).join(" ");
        }
        return null;
    };

    const QUALITY_META = {
        EASY: { color: "green",  label: "⚡ EASY — Rất nhanh" },
        GOOD: { color: "blue",   label: "👍 GOOD" },
        HARD: { color: "orange", label: "😓 HARD — Hơi chậm" },
        AGAIN:{ color: "red",    label: "🔁 AGAIN — Quá chậm / Sai" },
    };

    return (
        <Flex direction="column" align="center" w="full" maxW="600px" mx="auto" gap={6}>
            <Box
                bg="bg.panel"
                borderRadius="3xl"
                borderWidth="1px"
                borderColor="border.subtle"
                shadow="xl"
                p={{ base: 6, md: 8 }}
                w="full"
                textAlign="center"
                position="relative"
                overflow="hidden"
            >
                {/* Header info */}
                <Flex position="absolute" top={4} left={4} gap={2} align="center">
                    <Box w="6px" h="6px" borderRadius="full" bg="green.400" />
                    <Text fontSize="10px" fontWeight="800" color="green.600" letterSpacing="1px" textTransform="uppercase">
                        Nghe & Gõ từ
                    </Text>
                </Flex>

                <Flex position="absolute" top={4} right={4} gap={2} align="center">
                    <StudyTimer startTime={startTimeRef.current} isRunning={!submitted} stoppedTimeMs={finalTimeMs} />
                </Flex>

                <VStack gap={6} mb={8} mt={2}>
                    {/* Audio button */}
                    <Box position="relative">
                        <Box
                            p={6} bg="green.500" borderRadius="2xl" color="white"
                            cursor="pointer" onClick={() => speak(word.english)}
                            _hover={{ transform: "translateY(-2px)", bg: "green.600" }}
                            transition="all 0.2s"
                            shadow="lg"
                        >
                            <FiHeadphones size={32} />
                        </Box>
                        <Badge
                            position="absolute" bottom="-8px" left="50%" transform="translateX(-50%)"
                            bg="gray.800" _dark={{ bg: "white", color: "black" }} color="white"
                            fontSize="8px" px={2} borderRadius="full" fontWeight="900"
                        >
                            CTRL
                        </Badge>
                    </Box>

                    <Box>
                        <Text fontSize="lg" fontWeight="800" color="fg">
                            Nghe và gõ lại từ vựng
                        </Text>
                        {hintLevel > 0 && (
                            <Text mt={1} color="brand.solid" letterSpacing="3px" fontSize="md" fontWeight="bold">
                                {getHintText()}
                            </Text>
                        )}
                    </Box>
                </VStack>

                {word.example && (
                    <Box bg="bg.subtle" p={4} borderRadius="xl" mb={6} border="1px dashed" borderColor="border.strong">
                        <Text fontStyle="italic" color="fg" fontSize="sm">
                            "{word.example.replace(new RegExp((word.english || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "______")}"
                        </Text>
                        {word.exampleTranslation && (
                            <Text fontSize="xs" color="fg.muted" mt={1}>→ {word.exampleTranslation}</Text>
                        )}
                    </Box>
                )}

                {!submitted ? (
                    <VStack gap={4}>
                        <Input
                            ref={inputRef}
                            placeholder="Type what you hear..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            size="lg"
                            textAlign="center"
                            fontSize="xl"
                            fontWeight="bold"
                            borderRadius="xl"
                            h="56px"
                            maxW="320px"
                            bg="bg.subtle"
                            _focus={{ borderColor: "green.400", bg: "bg.panel" }}
                        />

                        <Flex gap={2} w="full" justify="center" flexWrap="wrap">
                            <Button
                                variant="ghost" size="sm" borderRadius="lg"
                                onClick={handleHint}
                                disabled={hintLevel >= word.english.length}
                            >
                                <FiHelpCircle style={{ marginRight: 6 }} /> Gợi ý (Ctrl+Space)
                            </Button>
                            <Button
                                colorPalette="green" size="md" borderRadius="xl" px={8}
                                onClick={handleSubmit}
                                disabled={!input.trim()}
                            >
                                Kiểm tra (Enter)
                            </Button>
                        </Flex>
                    </VStack>
                ) : (
                    <VStack gap={5}>
                        <Box
                            p={6} borderRadius="2xl" w="full"
                            bg={correct ? "green.50" : "red.50"}
                            borderWidth="1px"
                            borderColor={correct ? "green.200" : "red.200"}
                            _dark={{ bg: correct ? "green.900/20" : "red.900/20" }}
                        >
                            <Flex align="center" gap={3} justify="center" mb={2}>
                                <Icon as={correct ? FiCheck : FiX} boxSize={6} color={correct ? "green.500" : "red.500"} />
                                <Text fontSize="xl" fontWeight="800" color={correct ? "green.600" : "red.600"}>
                                    {correct ? "Chính xác! 🎉" : "Sai rồi bạn ơi 😢"}
                                </Text>
                            </Flex>

                            {/* Quality badge */}
                            {quality && (
                                <Flex justify="center" mb={2}>
                                    <Badge
                                        colorPalette={QUALITY_META[quality].color}
                                        variant="solid" px={3} py={1} borderRadius="lg" fontSize="xs" fontWeight="bold"
                                    >
                                        {QUALITY_META[quality].label}
                                    </Badge>
                                </Flex>
                            )}

                            {/* Wrong input strikethrough */}
                            {!correct && (
                                <Text fontSize="lg" color="red.400" fontWeight="600" mb={1} textDecoration="line-through" opacity={0.8}>
                                    {input}
                                </Text>
                            )}

                            <Text fontSize="3xl" fontWeight="900" color="brand.solid" letterSpacing="1px">
                                {word.english}
                            </Text>
                            {word.pronunciation && (
                                <Text fontSize="md" color="fg.muted" fontStyle="italic" mt={1}>
                                    {word.pronunciation}
                                </Text>
                            )}
                            {word.vietnamese && (
                                <Text fontSize="sm" fontWeight="bold" color="fg.muted" mt={1}>
                                    ({word.vietnamese})
                                </Text>
                            )}
                            {(synonymsStr || antonymsStr) && (
                                <Flex gap={2} align="center" justify="center" flexWrap="wrap" fontSize="xs" mt={2}>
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
                        </Box>

                        {word.example && (
                            <Box bg="bg.subtle" p={4} borderRadius="xl" w="full" border="1px dashed" borderColor="border.strong">
                                <Text fontStyle="italic" color="fg" fontSize="sm">"{word.example}"</Text>
                                {word.exampleTranslation && (
                                    <Text fontSize="xs" color="fg.muted" mt={1}>→ {word.exampleTranslation}</Text>
                                )}
                            </Box>
                        )}

                        <Button
                            colorPalette="blue" size="lg" w="full" borderRadius="xl"
                            onClick={handleNext} fontWeight="800"
                        >
                            Từ tiếp theo →
                        </Button>
                    </VStack>
                )}
            </Box>
        </Flex>
    );
};

export default ListenType;
