import React from "react";
import { Flex, Text, Icon } from "@chakra-ui/react";
import { FiClock } from "react-icons/fi";
import { calcQualityByTime } from "../../../shared/utils/calcQualityByTime.js";
import { useStudyStore } from "../../../stores/useStudyStore.js";

const StudyTimer = ({ isRunning, stoppedTimeMs }) => {
    const timeThresholds = useStudyStore((s) => s.timeThresholds);

    // Ẩn đồng hồ đếm thời gian khi đang làm câu để tránh mất tập trung
    if (isRunning || !stoppedTimeMs) {
        return null;
    }

    const currentQuality = calcQualityByTime(true, stoppedTimeMs, timeThresholds);

    let color = "gray.500";
    if (currentQuality === "EASY") color = "green.500";
    else if (currentQuality === "GOOD") color = "blue.500";
    else if (currentQuality === "HARD") color = "orange.500";
    else color = "red.500";

    const seconds = (stoppedTimeMs / 1000).toFixed(1);

    return (
        <Flex 
            align="center" 
            gap={1.5} 
            color={color} 
            bg={`${color.split('.')[0]}.50`} 
            px={3} 
            py={1.5} 
            borderRadius="full" 
            borderWidth="1px" 
            borderColor={`${color.split('.')[0]}.200`} 
            _dark={{ bg: `${color.split('.')[0]}.900/20` }}
            transition="all 0.2s"
            shadow="sm"
        >
            <Icon as={FiClock} />
            <Text fontSize="sm" fontWeight="900" fontFamily="monospace" textAlign="right">
                {seconds}s
            </Text>
        </Flex>
    );
};

export default StudyTimer;
