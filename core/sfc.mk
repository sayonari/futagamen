# Supafaust ＋ core/sfc_ext.cpp を組み立てる（core/build_sfc.sh から呼ぶ）．変数：SRC EXT O OUT CXX ARCHFLAGS LINK
CORE_DIR := $(SRC)
include $(SRC)/Makefile.common
FLAGS := -O3 $(ARCHFLAGS) -DNDEBUG -DLSB_FIRST -DPSS_STYLE=1 -D__LIBRETRO__ -DWANT_SNES_FAUST_EMU -D_GNU_SOURCE=1 -DGIT_VERSION='""' -fvisibility=hidden -fsigned-char -fwrapv -fno-strict-aliasing -fomit-frame-pointer -fPIC -std=c++17 -w -I$(SRC) -I$(SRC)/mednafen -I$(SRC)/mednafen/include $(PGO)
OBJS := $(patsubst $(SRC)/%.cpp,$(O)/%.o,$(SOURCES_CXX)) $(O)/sfc_ext.o
$(OUT): $(OBJS)
	$(CXX) $(ARCHFLAGS) $(PGO) $(LINK) -o $@ $^
$(O)/sfc_ext.o: $(EXT) ; @mkdir -p $(dir $@); $(CXX) $(FLAGS) -c -o $@ $<
$(O)/%.o: $(SRC)/%.cpp ; @mkdir -p $(dir $@); $(CXX) $(FLAGS) -MMD -c -o $@ $<
-include $(OBJS:.o=.d)
