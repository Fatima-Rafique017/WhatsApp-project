
import { useSocket as useSocketContext } from "../context/socketContext";

const useSocket = () => {
  return useSocketContext();
};

export default useSocket;
