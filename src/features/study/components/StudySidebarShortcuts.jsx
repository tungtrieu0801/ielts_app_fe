import React from "react";
import { Box, Flex, Text, Kbd, Badge } from "@chakra-ui/react";
import { FiCommand } from "react-icons/fi";

const MODE_SHORTCUTS = {
    flashcard: {
        label: "Flashcard",
        color: "purple",
        items: [
            { desc: "Lật thẻ", keys: ["Space"] },
            { desc: "Nghe phát âm", keys: ["Ctrl"] },
            { divider: true },
            { desc: "Quên (Again)", keys: ["1"] },
            { desc: "Khó (Hard)", keys: ["2"] },
            { desc: "Nhớ (Good)", keys: ["3"] },
            { desc: "Dễ (Easy)", keys: ["4"] },
        ],
    },
    fill: {
        label: "Fill-in",
        color: "orange",
        items: [
            { desc: "Kiểm tra / Tiếp theo", keys: ["Enter"] },
            { desc: "Từ tiếp theo (đã nộp)", keys: ["Space"] },
            { desc: "Nghe câu ví dụ", keys: ["Ctrl"] },
        ],
    },
    listen: {
        label: "Nghe gõ",
        color: "green",
        items: [
            { desc: "Gợi ý chữ cái", keys: ["Ctrl", "Space"] },
            { desc: "Hiện / ẩn ví dụ", keys: ["Ctrl", "E"] },
            { desc: "Nghe lại từ", keys: ["Ctrl"] },
            { desc: "Kiểm tra / Tiếp theo", keys: ["Enter"] },
        ],
    },
    read: {
        label: "Đọc gõ",
        color: "blue",
        items: [
            { desc: "Gợi ý chữ cái", keys: ["Ctrl", "Space"] },
            { desc: "Hiện / ẩn ví dụ", keys: ["Ctrl", "E"] },
            { desc: "Nghe từ (sau khi nộp)", keys: ["Ctrl"] },
            { desc: "Kiểm tra / Tiếp theo", keys: ["Enter"] },
        ],
    },
};

const StudySidebarShortcuts = ({ mode = "flashcard" }) => {
    const config = MODE_SHORTCUTS[mode] || MODE_SHORTCUTS.flashcard;

    return (
        <Box
            bg="bg.panel"
            borderRadius="2xl"
            p={5}
            borderWidth="1px"
            borderColor="border.subtle"
            shadow="sm"
            position={{ lg: "sticky" }}
            top={{ lg: "24px" }}
        >
            <Flex align="center" justify="space-between" gap={2} mb={4}>
                <Flex align="center" gap={2} color="fg.subtle">
                    <FiCommand size={15} />
                    <Text fontWeight="bold" fontSize="xs" textTransform="uppercase" letterSpacing="wider">
                        Phím tắt
                    </Text>
                </Flex>
                <Badge colorPalette={config.color} variant="subtle" size="sm" borderRadius="md">
                    {config.label}
                </Badge>
            </Flex>

            <Flex direction="column" gap={3}>
                {config.items.map((item, idx) => {
                    if (item.divider) {
                        return (
                            <Box
                                key={`div-${idx}`}
                                borderBottom="1px dashed"
                                borderColor="border.subtle"
                                my={0.5}
                            />
                        );
                    }

                    return (
                        <Flex key={item.desc} justify="space-between" align="center" gap={2}>
                            <Text fontSize="xs" color="fg.muted" fontWeight="medium">
                                {item.desc}
                            </Text>
                            <Flex align="center" gap={1} flexShrink={0}>
                                {item.keys.map((keyLabel, kIdx) => (
                                    <React.Fragment key={keyLabel}>
                                        {kIdx > 0 && (
                                            <Text fontSize="10px" color="fg.subtle" fontWeight="bold">
                                                +
                                            </Text>
                                        )}
                                        <Kbd size="sm" variant="subtle">
                                            {keyLabel}
                                        </Kbd>
                                    </React.Fragment>
                                ))}
                            </Flex>
                        </Flex>
                    );
                })}
            </Flex>
        </Box>
    );
};

export default StudySidebarShortcuts;
