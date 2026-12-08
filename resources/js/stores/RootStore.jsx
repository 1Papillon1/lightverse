// resources/js/stores/RootStore.js
import { createContext, useContext } from "react";
import UIStore from "./UIStore";
import UserStore from "./UserStore";
import MarketStore from "./MarketStore";
import TutorialStore from "./TutorialStore";
import AdminStore from "./AdminStore";
import UniverseStore from "./UniverseStore";
import NarratorStore from "./NarratorStore";
import VisualLoadStore from "./VisualLoadStore";
import AchievementsStore from "./AchievementsStore";
import LightStore from "./LightStore";
import NotificationsStore from "./NotificationsStore";
import VoxelStore from "./VoxelStore";
import CityStore from "./CityStore";
import { makeAutoObservable } from "mobx";


class RootStore {

    uiStore;
    userStore;
    marketStore;
    tutorialStore;
    adminStore;
    narratorStore;
    universeStore;
    visualLoadStore;
    achievementsStore;
    lightStore;
    notificationsStore;
    voxelStore;
    cityStore;

    constructor() {
        this.uiStore = new UIStore(this);
        this.userStore = new UserStore(this);
        this.marketStore = new MarketStore(this);
        this.tutorialStore = new TutorialStore(this);
        this.adminStore = new AdminStore(this);
        this.universeStore = new UniverseStore(this);
        this.narratorStore = new NarratorStore(this);
        this.visualLoadStore = new VisualLoadStore(this);
        this.achievementsStore = new AchievementsStore(this);
        this.lightStore = new LightStore(this);
        this.notificationsStore = new NotificationsStore(this);
        this.voxelStore = new VoxelStore(this);
        this.cityStore = new CityStore(this);

        makeAutoObservable(this);

    
    }

    navigate(navigateFn, path) {
        if (navigateFn) {
            navigateFn(path);
        }
    }
}

export const rootStore = new RootStore();
export const RootStoreContext = createContext(rootStore);

export const useRootStore = () => useContext(RootStoreContext);
