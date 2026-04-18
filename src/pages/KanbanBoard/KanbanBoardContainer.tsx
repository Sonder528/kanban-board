import type { BoardType, CardType, ColumnType } from "@/types/board";
import { useState, useEffect, useCallback } from "react";
import { DragDropContext, DropResult } from "@hello-pangea/dnd";
import { Button, useDisclosure } from "@heroui/react";
import { Trash2 } from "lucide-react";
import Column from "./components/Column";
import LoadingOverlay from "./components/LoadingOverlay";
import { loadBoard, saveBoard } from "@/utils/storage";
import { defaultBoard } from "@/data/defaultBoard";
import ConfirmationModal from "@/components/ConfirmationModal";

function deepCloneBoard(board: BoardType): BoardType {
  return {
    ...board,
    columns: board.columns.map(col => ({
      ...col,
      cards: col.cards.map(card => ({ ...card })),
    })),
  };
}

function updateColumnInBoard(
  board: BoardType,
  columnId: string,
  updater: (col: ColumnType) => ColumnType
): BoardType {
  return {
    ...board,
    columns: board.columns.map(col =>
      col.id === columnId ? updater(col) : col
    ),
  };
}

/**
 * KanbanBoardContainer component that manages the state and interactions of the Kanban board
 *
 * @component
 * @returns {JSX.Element} The rendered Kanban board with columns, cards, and management features
 */
export default function KanbanBoardContainer() {
  const [board, setBoard] = useState<BoardType | null>(null);
  const { isOpen, onOpen, onOpenChange } = useDisclosure();

  useEffect(() => {
    const saved = loadBoard();
    setBoard(saved ?? defaultBoard);
  }, []);

  const persistBoard = useCallback((newBoard: BoardType) => {
    setBoard(newBoard);
    saveBoard(newBoard);
  }, []);

  const makeId = () => crypto.randomUUID();

  const handleClearBoard = () => {
    if (!board) return;
    const updated: BoardType = {
      ...board,
      columns: board.columns.map(col => ({
        ...col,
        cards: [],
      })),
    };
    persistBoard(updated);
  };

  const handleAddCard = (columnId: string, title: string) => {
    if (!board) return;
    const col = board.columns.find(c => c.id === columnId);
    if (!col) return;

    const newCard: CardType = {
      id: makeId(),
      columnId,
      title,
      position: col.cards.length,
    };

    const updated = updateColumnInBoard(board, columnId, existingCol => ({
      ...existingCol,
      cards: [...existingCol.cards, newCard],
    }));

    persistBoard(updated);
  };

  const handleDeleteCard = (columnId: string, cardId: string) => {
    if (!board) return;

    const updated = updateColumnInBoard(board, columnId, existingCol => ({
      ...existingCol,
      cards: existingCol.cards
        .filter(c => c.id !== cardId)
        .map((c, i) => ({ ...c, position: i })),
    }));

    persistBoard(updated);
  };

  const handleEditCard = (columnId: string, cardId: string, title: string) => {
    if (!board) return;

    const updated = updateColumnInBoard(board, columnId, existingCol => ({
      ...existingCol,
      cards: existingCol.cards.map(c =>
        c.id === cardId ? { ...c, title } : c
      ),
    }));

    persistBoard(updated);
  };

  const onDragEnd = (result: DropResult) => {
    if (!result.destination || !board) return;
    const { source, destination } = result;

    const srcColId = source.droppableId;
    const dstColId = destination.droppableId;
    const srcIndex = source.index;
    const dstIndex = destination.index;

    if (srcColId === dstColId && srcIndex === dstIndex) return;

    const srcCol = board.columns.find(c => c.id === srcColId);
    const dstCol = board.columns.find(c => c.id === dstColId);
    if (!srcCol || !dstCol) return;

    const movedCard = srcCol.cards[srcIndex];
    if (!movedCard) return;

    let updated = { ...board };

    if (srcColId === dstColId) {
      const newCards = [...srcCol.cards];
      newCards.splice(srcIndex, 1);
      newCards.splice(dstIndex, 0, movedCard);

      updated = updateColumnInBoard(updated, srcColId, existingCol => ({
        ...existingCol,
        cards: newCards.map((c, i) => ({ ...c, position: i })),
      }));
    } else {
      const newSrcCards = srcCol.cards.filter((_, i) => i !== srcIndex);
      const newDstCards = [...dstCol.cards];
      newDstCards.splice(dstIndex, 0, { ...movedCard, columnId: dstColId });

      updated = updateColumnInBoard(updated, srcColId, existingCol => ({
        ...existingCol,
        cards: newSrcCards.map((c, i) => ({ ...c, position: i })),
      }));

      updated = updateColumnInBoard(updated, dstColId, existingCol => ({
        ...existingCol,
        cards: newDstCards.map((c, i) => ({ ...c, position: i })),
      }));
    }

    persistBoard(updated);
  };

  if (!board) return <LoadingOverlay />;

  return (
    <div className="flex flex-col h-full">
      <div className="flex justify-end mb-4">
        <Button
          color="danger"
          startContent={<Trash2 className="w-4 h-4" />}
          variant="light"
          onPress={onOpen}
        >
          Clear Board
        </Button>
      </div>
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex h-full space-x-4 overflow-x-auto px-2 py-2">
          {board.columns.map(col => (
            <Column
              key={col.id}
              column={col}
              onAddCard={handleAddCard}
              onDeleteCard={handleDeleteCard}
              onEditCard={handleEditCard}
            />
          ))}
        </div>
      </DragDropContext>

      <ConfirmationModal
        confirmText="Clear"
        isOpen={isOpen}
        message="Are you sure you want to clear all cards from the board? This action cannot be undone."
        title="Clear Board"
        onConfirm={handleClearBoard}
        onOpenChange={onOpenChange}
      />
    </div>
  );
}
