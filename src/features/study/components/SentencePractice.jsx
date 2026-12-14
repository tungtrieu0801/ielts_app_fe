import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
    Box,
    Flex,
    Text,
    Textarea,
    Button,
    Badge,
    VStack,
    SimpleGrid,
    Spinner,
} from "@chakra-ui/react";
import {
    FiCheckCircle,
    FiAlertCircle,
    FiXCircle,
    FiEdit3,
    FiSend,
    FiArrowRight,
    FiCpu,
    FiSliders,
} from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import SpeakButton from "../../../shared/components/SpeakButton.jsx";
import { speak } from "../../../shared/utils/speech.js";
import { checkSentencesApi } from "../../../services/studyApi.js";
import {
    parseWordRelations,
    getCachedTranslation,
    translateEnglishToVietnamese,
} from "../../../shared/utils/translateWord.js";

const LEVEL_COLORS = ["gray", "orange", "yellow", "blue", "purple", "green"];
const LEVEL_LABELS = ["Mới học", "Ngày 1", "Ngày 3", "Tuần 1", "Tuần 2", "Thành thạo"];

const TYPE_META = {
    original: { label: "Từ gốc", palette: "blue" },
    synonym: { label: "≈ Đồng nghĩa", palette: "teal" },
    antonym: { label: "≠ Trái nghĩa", palette: "pink" },
};

const VERDICT_META = {
    excellent: { label: "Xuất sắc", palette: "green", icon: FiCheckCircle },
    good: { label: "Đạt", palette: "blue", icon: FiCheckCircle },
    needs_improvement: { label: "Cần chỉnh sửa", palette: "orange", icon: FiAlertCircle },
    incorrect: { label: "Chưa đạt", palette: "red", icon: FiXCircle },
};

const QUALITY_META = {
    EASY: { color: "green", label: "⚡ EASY — Rất tốt" },
    GOOD: { color: "blue", label: "👍 GOOD — Đạt" },
    HARD: { color: "orange", label: "😓 HARD — Cần luyện thêm" },
    AGAIN: { color: "red", label: "🔁 AGAIN — Nên ôn lại" },
};

const SentencePractice = ({ word, onAnswer }) => {
    const navigate = useNavigate();
    const cardKey = word?.cardId || word?._id || word?.english;

    const targetItems = useMemo(() => {
        if (!word?.english) return [];
        const baseKey = word.english.trim().toLowerCase();

        const items = [
            {
                id: "orig-0",
                type: "original",
                word: word.english.trim(),
                key: baseKey,
                embeddedMeaning: word.vietnamese || "",
            },
        ];

        const synonyms = parseWordRelations(word.synonyms).filter((s) => s.key !== baseKey);
        synonyms.forEach((syn, idx) => {
            items.push({
                id: `syn-${idx}`,
                type: "synonym",
                word: syn.word,
                key: syn.key,
                embeddedMeaning: syn.embeddedMeaning || "",
            });
        });

        const antonyms = parseWordRelations(word.antonyms).filter((a) => a.key !== baseKey);
        antonyms.forEach((ant, idx) => {
            items.push({
                id: `ant-${idx}`,
                type: "antonym",
                word: ant.word,
                key: ant.key,
                embeddedMeaning: ant.embeddedMeaning || "",
            });
        });

        return items;
    }, [word]);

    const [sentences, setSentences] = useState({});
    const [result, setResult] = useState(null);
    const [checking, setChecking] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [meanings, setMeanings] = useState({});
    const [finalTimeMs, setFinalTimeMs] = useState(0);

    const startTimeRef = useRef(Date.now());
    const sessionCacheRef = useRef(new Map());

    // Load meanings for synonyms / antonyms
    useEffect(() => {
        let cancelled = false;
        const relationItems = targetItems.filter((item) => item.type !== "original");

        const initial = {};
        relationItems.forEach((item) => {
            const cached = item.embeddedMeaning || getCachedTranslation(item.key);
            if (cached) initial[item.key] = cached;
        });
        setMeanings(initial);

        const missing = relationItems.filter((item) => !initial[item.key]);
        if (missing.length === 0) return;

        (async () => {
            for (const item of missing) {
                if (cancelled) break;
                const translated = await translateEnglishToVietnamese(item.word);
                if (!cancelled && translated) {
                    setMeanings((prev) => ({ ...prev, [item.key]: translated }));
                }
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [targetItems]);

    // Restore cached drafts/results when switching card, or reset cleanly
    useEffect(() => {
        if (window.speechSynthesis) window.speechSynthesis.cancel();
        const cached = sessionCacheRef.current.get(cardKey);
        if (cached) {
            setSentences(cached.sentences || {});
            setResult(cached.result || null);
            setFinalTimeMs(cached.finalTimeMs || 0);
        } else {
            setSentences({});
            setResult(null);
            setFinalTimeMs(0);
        }
        setChecking(false);
        setErrorMsg("");
        startTimeRef.current = Date.now();
    }, [cardKey]);

    const filledCount = useMemo(
        () => targetItems.filter((item) => (sentences[item.id] || "").trim().length > 0).length,
        [targetItems, sentences]
    );

    const handleSentenceChange = (id, value) => {
        setErrorMsg("");
        setSentences((prev) => {
            const next = { ...prev, [id]: value };
            sessionCacheRef.current.set(cardKey, {
                sentences: next,
                result,
                finalTimeMs,
            });
            return next;
        });
    };

    const handleCheck = useCallback(async () => {
        if (checking || filledCount === 0) return;

        const payloadItems = targetItems
            .map((item) => ({
                id: item.id,
                word: item.word,
                type: item.type,
                meaningVi: item.embeddedMeaning || meanings[item.key] || "",
                sentence: (sentences[item.id] || "").trim(),
            }))
            .filter((item) => item.sentence.length > 0);

        if (payloadItems.length === 0) {
            setErrorMsg("Vui lòng đặt ít nhất 1 câu trước khi kiểm tra.");
            return;
        }

        setChecking(true);
        setErrorMsg("");
        const elapsed = Date.now() - startTimeRef.current;

        try {
            const data = await checkSentencesApi({
                baseWord: word.english,
                vietnamese: word.vietnamese || "",
                partOfSpeech: word.partOfSpeech || "",
                items: payloadItems,
            });
            setResult(data);
            setFinalTimeMs(elapsed);
            sessionCacheRef.current.set(cardKey, {
                sentences,
                result: data,
                finalTimeMs: elapsed,
            });
        } catch (err) {
            const msg =
                err?.response?.data?.message ||
                err?.message ||
                "Không thể kiểm tra câu lúc này. Vui lòng thử lại.";
            setErrorMsg(msg);
        } finally {
            setChecking(false);
        }
    }, [checking, filledCount, targetItems, meanings, sentences, word, cardKey]);

    const handleEditRetry = () => {
        setResult(null);
        setErrorMsg("");
        startTimeRef.current = Date.now();
        sessionCacheRef.current.set(cardKey, {
            sentences,
            result: null,
            finalTimeMs,
        });
    };

    const handleNext = useCallback(() => {
        if (!result) return;
        const quality = result.recommendedQuality || "GOOD";
        const isCorrect = (result.overallScore ?? 0) >= 6.5;
        onAnswer(word.cardId, quality, { isCorrect, timeMs: finalTimeMs });
    }, [result, onAnswer, word, finalTimeMs]);

    // Refs for global keyboard shortcut
    const handleCheckRef = useRef(handleCheck);
    handleCheckRef.current = handleCheck;
    const handleNextRef = useRef(handleNext);
    handleNextRef.current = handleNext;
    const resultRef = useRef(result);
    resultRef.current = result;
    const wordRef = useRef(word);
    wordRef.current = word;

    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.altKey || e.metaKey) return;
            const isInputFocused = ["INPUT", "TEXTAREA"].includes(e.target.tagName);

            if (e.ctrlKey && e.key === "Enter") {
                e.preventDefault();
                if (resultRef.current) {
                    handleNextRef.current();
                } else {
                    handleCheckRef.current();
                }
                return;
            }

            if (isInputFocused) return;

            if (!e.ctrlKey && (e.key === "1" || e.code === "Digit1")) {
                e.preventDefault();
                speak(wordRef.current?.english ?? "");
            } else if (!e.ctrlKey && (e.key === "2" || e.code === "Digit2")) {
                e.preventDefault();
                if (wordRef.current?.example) speak(wordRef.current.example);
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    if (!word) return null;

    const srsLevel = word?.srs?.level ?? 0;
    const srsStatus = word?.srs?.status ?? "NEW";
    const qualityMeta = QUALITY_META[result?.recommendedQuality] || QUALITY_META.GOOD;

    return (
        <Flex direction="column" align="center" w="full" maxW="1040px" mx="auto" gap={6}>
            <Box
                bg="bg.panel"
                borderRadius="3xl"
                borderWidth="1px"
                borderColor="border.subtle"
                shadow="xl"
                p={{ base: 6, md: 9 }}
                w="full"
                position="relative"
            >
                {/* Header badges */}
                <Flex justify="space-between" align="center" gap={3} flexWrap="wrap" mb={6}>
                    <Flex gap={2} align="center">
                        <Box w="8px" h="8px" borderRadius="full" bg="teal.400" flexShrink={0} />
                        <Text
                            fontSize="xs"
                            fontWeight="800"
                            color="teal.600"
                            _dark={{ color: "teal.300" }}
                            letterSpacing="1px"
                            textTransform="uppercase"
                        >
                            Đặt câu & AI phân tích lỗi
                        </Text>
                    </Flex>

                    <Flex gap={2} align="center" flexWrap="wrap">
                        <Button
                            size="xs"
                            variant="ghost"
                            color="fg.muted"
                            borderRadius="lg"
                            gap={1.5}
                            onClick={() => navigate("/settings?tab=ai")}
                            title="Cài đặt thứ tự ưu tiên Model AI"
                        >
                            <FiSliders size={13} /> Ưu tiên AI
                        </Button>
                        {srsStatus === "NEW" ? (
                            <Badge colorPalette="cyan" variant="solid" fontSize="xs" px={2.5} py={0.5} borderRadius="md">
                                ✨ TỪ MỚI
                            </Badge>
                        ) : (
                            <Badge
                                colorPalette={LEVEL_COLORS[srsLevel]}
                                variant="subtle"
                                fontSize="xs"
                                px={2.5}
                                py={0.5}
                                borderRadius="md"
                                fontWeight="bold"
                            >
                                SRS {srsLevel} · {LEVEL_LABELS[srsLevel] ?? ""}
                            </Badge>
                        )}
                        {word.level && (
                            <Badge colorPalette="purple" variant="subtle" fontSize="xs" px={2.5} py={0.5} borderRadius="md" fontWeight="bold">
                                {word.level}
                            </Badge>
                        )}
                    </Flex>
                </Flex>

                {/* Base Word Info */}
                <VStack gap={2} textAlign="center" mb={7} pb={6} borderBottomWidth="1px" borderColor="border.subtle">
                    <Flex align="center" justify="center" gap={3} flexWrap="wrap">
                        <Text fontSize={{ base: "3xl", md: "4xl" }} fontWeight="900" color="fg" letterSpacing="-0.5px">
                            {word.english}
                        </Text>
                        <SpeakButton text={word.english} size="md" label={`Nghe ${word.english}`} />
                    </Flex>
                    <Flex align="center" justify="center" gap={2.5} flexWrap="wrap">
                        {word.pronunciation && (
                            <Text fontSize="md" color="fg.muted" fontStyle="italic">
                                {word.pronunciation}
                            </Text>
                        )}
                        {word.partOfSpeech && (
                            <Badge colorPalette="blue" variant="subtle" px={3} py={0.5} borderRadius="full" fontSize="sm">
                                {word.partOfSpeech}
                            </Badge>
                        )}
                    </Flex>
                    <Text fontSize={{ base: "lg", md: "xl" }} fontWeight="700" color="brand.solid" mt={1}>
                        {word.vietnamese}
                    </Text>
                </VStack>

                {/* Mode 1: Editing Sentences */}
                {!result ? (
                    <VStack align="stretch" gap={5}>
                        <Flex justify="space-between" align="center" flexWrap="wrap" gap={2}>
                            <Text fontSize="sm" color="fg.muted" fontWeight="600">
                                Đặt câu tiếng Anh cho từ gốc{targetItems.length > 1 ? ", các từ đồng nghĩa và trái nghĩa bên dưới" : ""}:
                            </Text>
                            <Badge
                                colorPalette={filledCount === targetItems.length ? "green" : "gray"}
                                variant="subtle"
                                px={3}
                                py={1}
                                borderRadius="full"
                                fontSize="xs"
                            >
                                Đã viết {filledCount}/{targetItems.length} câu
                            </Badge>
                        </Flex>

                        {targetItems.map((item) => {
                            const meta = TYPE_META[item.type] || TYPE_META.original;
                            const meaning = item.embeddedMeaning || meanings[item.key] || "";
                            const val = sentences[item.id] || "";

                            return (
                                <Box
                                    key={item.id}
                                    p={5}
                                    borderRadius="2xl"
                                    bg="bg.subtle"
                                    borderWidth="1px"
                                    borderColor={val.trim() ? `${meta.palette}.300` : "border.muted"}
                                    transition="all 0.15s"
                                >
                                    <Flex justify="space-between" align="center" gap={3} mb={3} flexWrap="wrap">
                                        <Flex align="center" gap={2.5} flexWrap="wrap">
                                            <Badge colorPalette={meta.palette} variant="solid" fontSize="xs" px={2.5} py={0.5} borderRadius="md">
                                                {meta.label}
                                            </Badge>
                                            <Text fontSize="xl" fontWeight="800" color="fg">
                                                {item.word}
                                            </Text>
                                            <SpeakButton text={item.word} size="sm" label={`Nghe ${item.word}`} />
                                        </Flex>
                                        {meaning && (
                                            <Text fontSize="sm" color="fg.muted" fontWeight="600">
                                                ({meaning})
                                            </Text>
                                        )}
                                    </Flex>

                                    <Textarea
                                        value={val}
                                        onChange={(e) => handleSentenceChange(item.id, e.target.value)}
                                        placeholder={`Viết 1 câu tiếng Anh có chứa "${item.word}"...`}
                                        rows={2}
                                        resize="vertical"
                                        bg="bg.input"
                                        borderRadius="xl"
                                        fontSize="md"
                                        p={3.5}
                                        lineHeight="tall"
                                        disabled={checking}
                                    />
                                </Box>
                            );
                        })}

                        {errorMsg && (
                            <Box
                                p={4}
                                borderRadius="xl"
                                bg="danger.bg"
                                borderWidth="1px"
                                borderColor="red.300"
                                color="red.500"
                                fontSize="sm"
                                fontWeight="600"
                            >
                                {errorMsg}
                            </Box>
                        )}

                        <Flex justify="space-between" align="center" gap={3} pt={2} flexWrap="wrap">
                            <Text fontSize="sm" color="fg.muted">
                                Mẹo: Nhấn <strong>Ctrl + Enter</strong> để gửi kiểm tra toàn bộ câu.
                            </Text>
                            <Button
                                colorPalette="teal"
                                size="lg"
                                borderRadius="xl"
                                px={8}
                                fontWeight="bold"
                                onClick={handleCheck}
                                disabled={filledCount === 0 || checking}
                                loading={checking}
                                loadingText="AI đang chấm câu..."
                                gap={2}
                            >
                                <FiSend size={16} />
                                Kiểm tra ({filledCount} câu)
                            </Button>
                        </Flex>

                        {checking && (
                            <Flex align="center" justify="center" gap={3} py={2} color="fg.muted">
                                <Spinner size="sm" color="teal.500" />
                                <Text fontSize="sm" fontWeight="600">
                                    Đang gửi toàn bộ câu qua AI để kiểm tra ngữ pháp, ngữ cảnh và phân tích lỗi sai...
                                </Text>
                            </Flex>
                        )}
                    </VStack>
                ) : (
                    /* Mode 2: Results & Detailed Error Analysis */
                    <VStack align="stretch" gap={5}>
                        {/* Overall Score Banner */}
                        <Box
                            p={6}
                            borderRadius="2xl"
                            bg={(result.overallScore ?? 0) >= 6.5 ? "green.50" : "orange.50"}
                            _dark={{ bg: (result.overallScore ?? 0) >= 6.5 ? "green.900/20" : "orange.900/20" }}
                            borderWidth="1px"
                            borderColor={(result.overallScore ?? 0) >= 6.5 ? "green.200" : "orange.200"}
                        >
                            <Flex justify="space-between" align="center" flexWrap="wrap" gap={3} mb={3}>
                                <Flex align="center" gap={3}>
                                    <Text fontSize="3xl" fontWeight="900" color={(result.overallScore ?? 0) >= 6.5 ? "green.600" : "orange.600"}>
                                        {result.overallScore}/10
                                    </Text>
                                    <Badge colorPalette={qualityMeta.color} variant="solid" px={3.5} py={1} borderRadius="lg" fontSize="sm" fontWeight="bold">
                                        {qualityMeta.label}
                                    </Badge>
                                </Flex>

                                {result.aiMeta?.displayName && (
                                    <Badge colorPalette="gray" variant="subtle" px={3} py={1} borderRadius="lg" fontSize="xs">
                                        <Flex align="center" gap={1.5}>
                                            <FiCpu size={13} />
                                            <span>
                                                Ưu tiên #{result.aiMeta.tier}: {result.aiMeta.displayName} ({result.aiMeta.requestsUsedToday}/{result.aiMeta.rpdLimit})
                                            </span>
                                        </Flex>
                                    </Badge>
                                )}
                            </Flex>

                            {result.overallFeedbackVi && (
                                <Text fontSize="md" color="fg" fontWeight="600" lineHeight="tall">
                                    {result.overallFeedbackVi}
                                </Text>
                            )}
                        </Box>

                        {/* Individual Sentence Analysis */}
                        {(result.items || []).map((item) => {
                            const typeMeta = TYPE_META[item.type] || TYPE_META.original;
                            const verdictMeta = VERDICT_META[item.verdict] || VERDICT_META.needs_improvement;
                            const VerdictIcon = verdictMeta.icon;
                            const hasErrors = Array.isArray(item.errors) && item.errors.length > 0;

                            return (
                                <Box
                                    key={item.id}
                                    p={{ base: 5, md: 6 }}
                                    borderRadius="2xl"
                                    bg="bg.subtle"
                                    borderWidth="1px"
                                    borderColor={`${verdictMeta.palette}.200`}
                                    _dark={{ borderColor: `${verdictMeta.palette}.800` }}
                                >
                                    {/* Item Header */}
                                    <Flex justify="space-between" align="center" gap={3} flexWrap="wrap" mb={3.5}>
                                        <Flex align="center" gap={2.5} flexWrap="wrap">
                                            <Badge colorPalette={typeMeta.palette} variant="solid" fontSize="xs" px={2.5} py={0.5} borderRadius="md">
                                                {typeMeta.label}
                                            </Badge>
                                            <Text fontSize="xl" fontWeight="800" color="fg">
                                                {item.word}
                                            </Text>
                                            <SpeakButton text={item.word} size="sm" label={`Nghe ${item.word}`} />
                                        </Flex>

                                        <Badge colorPalette={verdictMeta.palette} variant="subtle" px={3} py={1} borderRadius="lg" fontSize="sm">
                                            <Flex align="center" gap={1.5}>
                                                <VerdictIcon size={14} />
                                                <span>{verdictMeta.label} · {item.score}/10</span>
                                            </Flex>
                                        </Badge>
                                    </Flex>

                                    {/* User Sentence */}
                                    <Box p={4} borderRadius="xl" bg="bg.panel" borderWidth="1px" borderColor="border.subtle" mb={4}>
                                        <Text fontSize="xs" fontWeight="800" color="fg.muted" textTransform="uppercase" mb={1}>
                                            Câu bạn đã viết
                                        </Text>
                                        <Text fontSize="md" fontWeight="600" color="fg" lineHeight="tall">
                                            "{item.sentence}"
                                        </Text>
                                    </Box>

                                    {/* Errors Breakdown */}
                                    {hasErrors ? (
                                        <VStack align="stretch" gap={2.5} mb={4}>
                                            <Text fontSize="xs" fontWeight="800" color="red.500" textTransform="uppercase" letterSpacing="wide">
                                                Phân tích lỗi sai ({item.errors.length})
                                            </Text>
                                            {item.errors.map((err, eIdx) => (
                                                <Box
                                                    key={eIdx}
                                                    p={3.5}
                                                    borderRadius="xl"
                                                    bg="red.50"
                                                    _dark={{ bg: "red.900/20" }}
                                                    borderWidth="1px"
                                                    borderColor="red.200"
                                                >
                                                    <Text fontSize="sm" fontWeight="800" color="red.600" _dark={{ color: "red.300" }}>
                                                        • {err.issue}
                                                    </Text>
                                                    {err.explanationVi && (
                                                        <Text fontSize="sm" color="fg" mt={1} lineHeight="tall">
                                                            {err.explanationVi}
                                                        </Text>
                                                    )}
                                                    {err.suggestion && (
                                                        <Text fontSize="sm" fontWeight="700" color="teal.600" _dark={{ color: "teal.300" }} mt={1.5}>
                                                            → Gợi ý sửa: {err.suggestion}
                                                        </Text>
                                                    )}
                                                </Box>
                                            ))}
                                        </VStack>
                                    ) : (
                                        <Text fontSize="sm" fontWeight="700" color="green.600" _dark={{ color: "green.300" }} mb={4}>
                                            ✔ Không phát hiện lỗi ngữ pháp hay lỗi dùng từ.
                                        </Text>
                                    )}

                                    {/* Corrected & Better IELTS Sentence */}
                                    <SimpleGrid columns={{ base: 1, md: item.correctedSentence && item.betterSentence ? 2 : 1 }} gap={3}>
                                        {item.correctedSentence && (
                                            <Flex align="center" justify="space-between" gap={3} p={3.5} borderRadius="xl" bg="blue.50" _dark={{ bg: "blue.900/20" }}>
                                                <Box>
                                                    <Text fontSize="xs" fontWeight="800" color="blue.600" _dark={{ color: "blue.300" }} textTransform="uppercase" mb={0.5}>
                                                        Câu sửa chuẩn
                                                    </Text>
                                                    <Text fontSize="sm" fontWeight="600" color="fg" lineHeight="tall">
                                                        {item.correctedSentence}
                                                    </Text>
                                                </Box>
                                                <SpeakButton text={item.correctedSentence} size="sm" label="Nghe câu sửa chuẩn" />
                                            </Flex>
                                        )}

                                        {item.betterSentence && (
                                            <Flex align="center" justify="space-between" gap={3} p={3.5} borderRadius="xl" bg="teal.50" _dark={{ bg: "teal.900/20" }}>
                                                <Box>
                                                    <Text fontSize="xs" fontWeight="800" color="teal.600" _dark={{ color: "teal.300" }} textTransform="uppercase" mb={0.5}>
                                                        Câu mẫu nâng band IELTS
                                                    </Text>
                                                    <Text fontSize="sm" fontWeight="600" color="fg" fontStyle="italic" lineHeight="tall">
                                                        "{item.betterSentence}"
                                                    </Text>
                                                </Box>
                                                <SpeakButton text={item.betterSentence} size="sm" label="Nghe câu mẫu" />
                                            </Flex>
                                        )}
                                    </SimpleGrid>

                                    {item.feedbackVi && (
                                        <Text fontSize="sm" color="fg.muted" mt={3.5} lineHeight="tall">
                                            💡 {item.feedbackVi}
                                        </Text>
                                    )}
                                </Box>
                            );
                        })}

                        {/* Post-check Actions */}
                        <Flex gap={3} pt={2} flexWrap="wrap">
                            <Button
                                variant="outline"
                                size="lg"
                                borderRadius="xl"
                                fontWeight="bold"
                                onClick={handleEditRetry}
                                gap={2}
                            >
                                <FiEdit3 size={16} /> Sửa & kiểm tra lại
                            </Button>
                            <Button
                                flex={1}
                                colorPalette="blue"
                                size="lg"
                                borderRadius="xl"
                                fontWeight="800"
                                onClick={handleNext}
                                gap={2}
                            >
                                Từ tiếp theo
                                <FiArrowRight size={17} />
                            </Button>
                        </Flex>
                    </VStack>
                )}
            </Box>
        </Flex>
    );
};

export default SentencePractice;
